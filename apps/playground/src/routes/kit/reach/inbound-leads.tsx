// Who opens it: the head of growth, at the start of a month.
// The question: are inbound leads growing against last year, and how fast?
// The figures that answer: this year's total with its change on last year, and the trend's slope a period.
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useControl, useFormat } from 'basalt-ui'
import { CartesianChart, ChartCard, lineY, useChartFocus } from 'basalt-ui/charts'
import type { Series } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { RefreshCw, SlidersHorizontal } from 'lucide-react'
import type { ReactElement } from 'react'
import tokens from '../../../basalt.tokens'
import { AS_OF, NOW, YEAR, linearTrend, movingAverage } from '../../../demo/reach-inbound-leads'
import type { LeadPeriod } from '../../../demo/reach-inbound-leads'
import { inboundLeadsQuery } from '../../../queries/reach-inbound-leads'

const COLOR = tokens.series.reach
const TREND = tokens.series.reachInboundLeads.trend

/** The grain, the trend and the display layers live in the address: a shared link opens the same view. */
const store = defineControls({
  id: 'reach-inbound-leads',
  scope: 'page',
  fields: {
    prior: field.boolean(true),
    points: field.boolean(true),
    fill: field.boolean(true),
    smooth: field.boolean(true),
  },
  widgets: {
    leads: {
      grain: field
        .enum(['month', 'quarter'], 'month')
        .labels({ month: 'Month', quarter: 'Quarter' }),
      trend: field
        .enum(['none', 'linear', 'average'], 'linear')
        .labels({ none: 'No trend', linear: 'Linear trend', average: 'Moving average' }),
    },
  },
})

const W = store.widget.leads

function InboundLeadsRoute(): ReactElement {
  const f = useFormat()
  const [grain] = useControl(W.grain)
  const [trend] = useControl(W.trend)
  const [showPrior] = useControl(store.field.prior)
  const [points] = useControl(store.field.points)
  const [fill] = useControl(store.field.fill)
  const [smooth] = useControl(store.field.smooth)
  const live = useQuery(inboundLeadsQuery(grain))
  const query = shotState(live)
  const rows = query.data
  const focus = useChartFocus(rows, {
    announce: (p) =>
      `${p.name}: ${f.number(p.leads)} leads in ${YEAR}, ${f.number(p.prior)} in ${YEAR - 1}`,
  })

  const total = rows?.reduce((sum, p) => sum + p.leads, 0)
  const prior = rows?.reduce((sum, p) => sum + p.prior, 0)
  const ready = total !== undefined && prior !== undefined && prior > 0
  const span =
    rows === undefined ? '' : `${rows[0]?.label ?? ''} to ${rows.at(-1)?.label ?? ''} ${YEAR}`
  const yStep = grain === 'month' ? 200 : 500
  const peak = Math.max(...(rows ?? []).map((p) => Math.max(p.leads, p.prior)))
  const yTicks = [0, 1, 2, 3, 4].map((n) => n * yStep).filter((v) => v <= peak)
  const step = grain === 'month' ? 'a month' : 'a quarter'
  const curve = smooth ? ('monotone' as const) : ('linear' as const)
  const change = (p: LeadPeriod): string =>
    `${p.leads >= p.prior ? '+' : '\u2212'}${f.percent(Math.abs(p.leads / p.prior - 1), { maximumFractionDigits: 1 })}`

  const series: Series<LeadPeriod>[] = [
    {
      mark: 'line',
      key: 'leads',
      label: String(YEAR),
      color: COLOR.measure,
      y: (p) => p.leads,
      curve,
      weight: 'strong',
      ...(fill ? { area: 'fade' as const } : {}),
      getMarker: () => (points ? {} : null),
    },
  ]
  if (showPrior)
    series.push({
      mark: 'line',
      key: 'prior',
      label: String(YEAR - 1),
      color: COLOR.compare,
      y: (p) => p.prior,
      curve,
      weight: 'quiet',
      getMarker: () => (points ? { r: 3 } : null),
    })
  const fit = rows === undefined ? null : linearTrend(rows)
  const slope =
    fit === null
      ? ''
      : `${fit.slope >= 0 ? '+' : '\u2212'}${f.number(Math.abs(Math.round(fit.slope)))} leads ${step}`
  if (trend === 'linear' && fit !== null)
    series.push({
      mark: 'custom',
      key: 'trend',
      label: `Linear trend, ${slope}`,
      color: TREND,
      swatch: 'line',
      dash: true,
      tooltip: false,
      y: fit.at,
      draw: ({ rows: drawn, ink }) => [
        lineY(drawn, { x: (p) => p.label, y: fit.at, stroke: ink(), strokeDasharray: '4 4' }),
      ],
    })
  if (trend === 'average' && rows !== undefined) {
    const mean = movingAverage(rows)
    series.push({
      mark: 'custom',
      key: 'average',
      label: '3-period average',
      color: TREND,
      swatch: 'line',
      dash: true,
      tooltip: false,
      y: mean,
      draw: ({ rows: drawn, ink }) => [
        lineY(
          drawn.filter((p) => mean(p) !== null),
          { x: (p) => p.label, y: (p) => mean(p) ?? 0, stroke: ink(), strokeDasharray: '4 4' },
        ),
      ],
    })
  }

  return (
    <Page area="reach-inbound-leads">
      <ChartCard
        title="Inbound leads"
        subtitle="Web forms, chat and demo requests"
        controls={filterSlot([spec(W.grain, 'Grain', { as: 'segmented' }), spec(W.trend, 'Trend')])}
        actions={[
          {
            kind: 'checks',
            id: 'display',
            label: 'Display',
            icon: SlidersHorizontal,
            items: [
              { label: `Compare with ${YEAR - 1}`, handle: store.field.prior },
              { label: 'Data points', handle: store.field.points },
              { label: 'Area fill', handle: store.field.fill },
              { label: 'Smooth curve', handle: store.field.smooth },
            ],
          },
          {
            id: 'refresh',
            label: 'Refresh',
            icon: RefreshCw,
            display: 'icon',
            run: () => void live.refetch(),
          },
        ]}
        menu={[
          {
            id: 'copy-summary',
            label: 'Copy summary',
            run: () =>
              void navigator.clipboard?.writeText(
                ready
                  ? `Inbound leads ${YEAR}: ${f.number(total)}, ${f.number(prior)} in ${YEAR - 1}`
                  : '',
              ),
          },
          {
            id: 'copy-link',
            label: 'Copy link',
            run: () => void navigator.clipboard?.writeText(window.location.href),
          },
        ]}
        expand
        csv={{
          filename: `inbound-leads-${grain}`,
          columns: [
            {
              label: grain === 'month' ? 'Month' : 'Quarter',
              values: (rows ?? []).map((p) => p.at),
            },
            { label: `Leads ${YEAR}`, values: (rows ?? []).map((p) => p.leads) },
            { label: `Leads ${YEAR - 1}`, values: (rows ?? []).map((p) => p.prior) },
          ],
        }}
        phase={query}
        empty={{
          cause: `No inbound leads logged for ${YEAR} yet. They appear with the first form or chat.`,
        }}
        height="tall"
        figure={{
          value: ready ? total : null,
          unit: 'leads',
          delta: ready
            ? {
                value: `+${f.percent(total / prior - 1, { maximumFractionDigits: 1 })}`,
                polarity: 'up-good',
                label: `vs ${f.number(prior)} in ${YEAR - 1}`,
              }
            : { value: '', polarity: 'neutral', label: '' },
          period: focus.readout(span, (p) =>
            showPrior
              ? `${p.name}: ${f.number(p.leads)} vs ${f.number(p.prior)}, ${change(p)}`
              : `${p.name}: ${f.number(p.leads)}`,
          ),
        }}
        footer={[{ label: 'Updated', value: f.relative(AS_OF, NOW), mono: true }]}
        chart={(box) =>
          rows === undefined ? null : (
            <CartesianChart
              label={`Inbound leads per ${grain}, ${YEAR} against ${YEAR - 1}`}
              data={rows}
              x={{ value: (p) => p.label, ticks: rows.map((p) => p.label) }}
              y={{ domain: { floor: 0, pad: 0.08 }, ticks: yTicks }}
              series={series}
              focus={focus}
              tooltip={false}
              height={box.height}
            />
          )
        }
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/inbound-leads')({
  staticData: { title: 'Inbound leads' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: InboundLeadsRoute,
})
