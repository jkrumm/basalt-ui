import { createFileRoute } from '@tanstack/react-router'
import { useFormat } from 'basalt-ui'
import {
  CartesianChart,
  ChartCard,
  RangeNavigator,
  useChartFocus,
  useFocusScope,
} from 'basalt-ui/charts'
import type { ChartWindowSpans, FocusScope } from 'basalt-ui/charts'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import { VirtualList } from 'basalt-ui/ui/virtual-list'
import type { ReactElement } from 'react'
import { DEMO_SERIES } from '../../demo/series'
import { candleSeries } from '../../recipes/candlestick'
import type { Candle } from '../../recipes/candlestick'

/** A seeded PRNG (mulberry32): the same rows on every load, so the figures and the readouts hold still. */
function prng(seed: number): () => number {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DAY = 86_400_000
const QUARTER_HOUR = 15 * 60_000
const START = Date.UTC(2025, 0, 1)
/** A price every 15 minutes is 96 a day: one daily candle per 96 prices, 521 candles for 50,000 prices. */
const PER_DAY = 96

type Tick = { at: Date; price: number }
type RequestRow = { id: string; latency: number; errors: number }

const PRICES: readonly Tick[] = (() => {
  const rnd = prng(7)
  let price = 30_000
  return Array.from({ length: 50_000 }, (_, i) => {
    price = Math.max(1_000, price * (1 + (rnd() - 0.5) * 0.004))
    return { at: new Date(START + i * QUARTER_HOUR), price: Math.round(price * 100) / 100 }
  })
})()

function toCandles(ticks: readonly Tick[]): Candle[] {
  const candles: Candle[] = []
  for (let i = 0; i < ticks.length; i += PER_DAY) {
    const part = ticks.slice(i, i + PER_DAY)
    const first = part[0]
    const last = part.at(-1)
    if (first === undefined || last === undefined) continue
    candles.push({
      at: new Date(START + (i / PER_DAY) * DAY),
      open: first.price,
      high: Math.max(...part.map((t) => t.price)),
      low: Math.min(...part.map((t) => t.price)),
      close: last.price,
    })
  }
  return candles
}

const CANDLES: readonly Candle[] = toCandles(PRICES)
const CANDLE_LOW = Math.min(...CANDLES.map((c) => c.low))
const CANDLE_HIGH = Math.max(...CANDLES.map((c) => c.high))
/** The domain holds every wick, so the custom marks never leave the plot. */
const CANDLE_DOMAIN: [number, number] = [
  Math.floor(CANDLE_LOW * 0.98),
  Math.ceil(CANDLE_HIGH * 1.02),
]

const REQUESTS: readonly RequestRow[] = (() => {
  const rnd = prng(11)
  return Array.from({ length: 5_000 }, (_, i) => {
    const latency = Math.round(20 + rnd() * 380)
    return {
      id: `req-${i + 1}`,
      latency,
      errors: Math.round((latency / 400 + rnd() * 0.6) * 100) / 100,
    }
  })
})()

const WINDOWS = ['1w', '1m', '6m', '1y', 'all'] as const
const SPANS: ChartWindowSpans<(typeof WINDOWS)[number]> = {
  '1w': 7,
  '1m': 30,
  '6m': 182,
  '1y': 365,
  all: 'all',
}

const page = defineControls({
  id: 'ref-dense-charts',
  scope: 'page',
  fields: {
    window: field
      .range({ presets: WINDOWS, fallback: 'all', custom: true })
      .labels({ '1w': '1W', '1m': '1M', '6m': '6M', '1y': '1Y', all: 'All', custom: 'Custom' }),
  },
})

function PriceCard(): ReactElement {
  const f = useFormat()
  const money = (v: number): string => f.number(v, { style: 'currency', currency: 'USD' })
  const { window: range } = page.useValues()
  const view = RangeNavigator.window(PRICES, (t) => t.at, range, SPANS)
  const first = view.data[0]
  const last = view.data.at(-1)
  const change =
    first === undefined || last === undefined ? 0 : (last.price / first.price - 1) * 100
  return (
    <div className="grid h-120 shrink-0 grid-rows-1">
      <ChartCard
        title="Price"
        subtitle="one price every 15 minutes over 521 days, the window below picks the span"
        figure={{
          value: last?.price ?? 0,
          unit: 'USD',
          delta: {
            value: `${f.number(change, { signDisplay: 'always', maximumFractionDigits: 1 })} %`,
            polarity: change >= 0 ? 'up-good' : 'up-bad',
            label: 'over the window',
          },
        }}
        height="fill"
        panes={[
          {
            weight: 3,
            chart: () => (
              <CartesianChart
                height="fill"
                label="Price over the selected window, one point every 15 minutes"
                data={view.data}
                x={{ value: (t) => t.at, domain: view.domain }}
                y={{ title: 'USD', format: money }}
                series={[
                  {
                    mark: 'line',
                    key: 'price',
                    label: 'Price',
                    color: DEMO_SERIES.sessions,
                    y: (t) => t.price,
                  },
                ]}
              />
            ),
          },
          {
            weight: 1,
            chart: () => (
              <RangeNavigator
                label="Price window: pan and zoom the whole 50,000 prices"
                data={PRICES}
                x={(t) => t.at}
                y={(t) => t.price}
                color={DEMO_SERIES.sessions}
                window={page.field.window}
                spans={SPANS}
                height="fill"
              />
            ),
          },
        ]}
      />
    </div>
  )
}

function CandleCard(): ReactElement {
  const f = useFormat()
  const money = (v: number): string => f.number(v, { style: 'currency', currency: 'USD' })
  return (
    <ChartCard
      title="Daily candles"
      subtitle="open, high, low and close per day, the same price aggregated"
      figure={{
        value: CANDLES.length,
        unit: 'days',
        period: 'one candle a day',
      }}
      chart={(box) => (
        <CartesianChart
          height={box.height}
          label="Open, high, low and close per day: up days in one color, down days in the other"
          data={CANDLES}
          x={{ value: (c) => c.at }}
          y={{ domain: CANDLE_DOMAIN, format: money }}
          series={[
            candleSeries('up', DEMO_SERIES.signups),
            candleSeries('down', DEMO_SERIES.churn),
          ]}
          tooltip={{
            rows: (c) => [
              { label: 'Open', value: money(c.open) },
              { label: 'High', value: money(c.high) },
              { label: 'Low', value: money(c.low) },
              { label: 'Close', value: money(c.close) },
            ],
          }}
        />
      )}
    />
  )
}

function RequestsCard({ scope }: { scope: FocusScope<RequestRow> }): ReactElement {
  const focus = useChartFocus(scope)
  return (
    <ChartCard
      title="Requests"
      subtitle="latency against error rate, one dot per request"
      figure={{
        value: REQUESTS.length,
        unit: 'requests',
        period: focus.readout('all requests', (r) => `${r.latency} ms, ${r.errors} % errors`),
      }}
      chart={(box) => (
        <CartesianChart
          height={box.height}
          label="Error rate against latency for 5,000 requests"
          data={REQUESTS}
          x={{ value: (r) => r.latency, title: 'Latency, ms' }}
          y={{ format: (v) => `${v}%` }}
          series={[
            {
              mark: 'dot',
              key: 'requests',
              label: 'Requests',
              color: DEMO_SERIES.sessions,
              y: (r) => r.errors,
            },
          ]}
          focus={focus}
        />
      )}
    />
  )
}

const c = col<RequestRow>()

export const Route = createFileRoute('/ref/dense-charts')({
  staticData: { title: 'Dense charts' },
  component: DenseChartsRoute,
})

function DenseChartsRoute(): ReactElement {
  const scope = useFocusScope(REQUESTS, {
    announce: (r) => `${r.id}: ${r.latency} ms, ${r.errors} % errors`,
  })
  const table = useDataTable({
    id: 'ref-dense-charts-requests',
    label: 'Requests',
    columns: [
      c.text('id', { header: 'Request' }),
      c.number('latency', { header: 'Latency', unit: 'ms', digits: 0 }),
      c.number('errors', { header: 'Error rate', unit: '%', digits: 2 }),
    ],
    data: REQUESTS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return (
    <Page area="ref-dense-charts">
      <PageBar title="Dense charts" />
      <PriceCard />
      <CandleCard />
      <RequestsCard scope={scope} />
      <Section title="Requests">
        <DataTable
          table={table}
          height={{ maxRows: 12 }}
          virtual={VirtualList}
          focus={{ focus: scope, id: (r) => r.id }}
        />
      </Section>
      {scope.live}
    </Page>
  )
}
