// Who opens it: a collector watching one collection before buying or selling.
// The question: where is the floor now against the alert, and how wide is the gap to the top bid?
// The figures that answer: the lowest ask with its change over the window, the top bid and spread, the line under the alert.
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useControl, useFormat } from 'basalt-ui'
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import type { Series } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { Bell, Shell } from 'lucide-react'
import type { ReactElement } from 'react'
import tokens from '../../../basalt.tokens'
import { label } from '../../../demo/i18n'
import { WINDOW_CODES } from '../../../demo/untranslated'
import {
  ALERT,
  AS_OF,
  COLLECTION,
  NOW,
  SOL_USD,
  withCrossings,
} from '../../../demo/reach-floor-price'
import type { FloorDay } from '../../../demo/reach-floor-price'
import { floorPriceQuery } from '../../../queries/reach-floor-price'

const COLOR = tokens.series.reach

/** The window and the alert switch live in the address: a shared link opens the same view. */
const store = defineControls({
  id: 'reach-floor-price',
  scope: 'page',
  fields: { notify: field.boolean(true) },
  widgets: {
    floor: {
      window: field.enum(['7d', '30d', '90d', '1y'], '90d').labels(WINDOW_CODES),
    },
  },
})

function FloorPriceRoute(): ReactElement {
  const f = useFormat()
  const { t } = useLingui()
  const past = {
    '7d': t`past 7 days`,
    '30d': t`past 30 days`,
    '90d': t`past 90 days`,
    '1y': t`past year`,
  } as const
  const [window] = useControl(store.widget.floor.window)
  const [notify] = useControl(store.field.notify)
  const query = shotState(useQuery(floorPriceQuery(window)))
  const days = query.data
  const drawn = days === undefined ? undefined : withCrossings(days, ALERT)

  const sol = (v: number, places = 2): string =>
    `${f.number(v, { minimumFractionDigits: places, maximumFractionDigits: places })} SOL`
  const signed = (v: number, text: string): string => `${v < 0 ? '\u2212' : '+'}${text}`
  const first = days?.[0]
  const last = days?.at(-1)
  const ready = first !== undefined && last !== undefined
  const change = ready ? last.floor - first.floor : 0
  const high = days?.reduce<FloorDay | undefined>(
    (top, d) => (top === undefined || d.floor > top.floor ? d : top),
    undefined,
  )
  const volume = days?.reduce((sum, d) => sum + d.volume, 0) ?? 0
  const sales = days?.reduce((sum, d) => sum + d.sales, 0) ?? 0
  const avgSpread =
    days === undefined || days.length === 0
      ? 0
      : days.reduce((sum, d) => sum + (d.floor - d.bid) / d.floor, 0) / days.length

  const series: Series<FloorDay>[] = [
    {
      mark: 'band',
      key: 'spread',
      label: t`Spread`,
      color: COLOR.compare,
      low: (d) => d.bid,
      high: (d) => d.floor,
      tooltip: false,
    },
    {
      mark: 'line',
      key: 'floor',
      label: t`Floor`,
      color: COLOR.measure,
      y: (d) => (d.floor >= ALERT ? d.floor : null),
      format: (v) => sol(v),
      getMarker: (d) => (d === drawn?.at(-1) ? { r: 4 } : null),
    },
    {
      mark: 'line',
      key: 'below',
      label: t`Below alert`,
      color: COLOR.breach,
      y: (d) => (d.floor <= ALERT ? d.floor : null),
      format: (v) => sol(v),
      getMarker: (d) => (d === drawn?.at(-1) ? { r: 4 } : null),
    },
    {
      mark: 'line',
      key: 'bid',
      label: t`Top bid`,
      color: COLOR.compare,
      y: (d) => d.bid,
      format: (v) => sol(v),
      dash: true,
      weight: 'quiet',
    },
  ]

  return (
    <Page area="reach-floor-price">
      <ChartCard
        icon={Shell}
        title={t`Floor price`}
        badge={
          notify
            ? { label: t`Alert ${sol(ALERT)}`, icon: Bell }
            : { label: t`Alert off`, icon: Bell }
        }
        subtitle={[
          COLLECTION.name,
          t`${plural(COLLECTION.items, { one: '# item', other: '# items' })}`,
        ]}
        controls={filterSlot([spec(store.widget.floor.window, t`Window`, { as: 'segmented' })])}
        actions={[
          { kind: 'toggle', id: 'alert', label: t`Alert`, icon: Bell, handle: store.field.notify },
        ]}
        menu={[
          {
            id: 'copy-summary',
            label: t`Copy summary`,
            run: () =>
              void navigator.clipboard?.writeText(
                ready
                  ? `${COLLECTION.name} floor ${sol(last.floor)}, top bid ${sol(last.bid)}`
                  : '',
              ),
          },
          {
            id: 'copy-link',
            label: t`Copy link`,
            run: () => void navigator.clipboard?.writeText(globalThis.location.href),
          },
        ]}
        expand
        csv={{
          filename: `floor-price-${window}`,
          columns: [
            { label: t`Day`, values: (days ?? []).map((d) => d.at) },
            { label: t`Floor, SOL`, values: (days ?? []).map((d) => d.floor) },
            { label: t`Top bid, SOL`, values: (days ?? []).map((d) => d.bid) },
            { label: t`Sales`, values: (days ?? []).map((d) => d.sales) },
          ],
        }}
        phase={query}
        empty={{
          cause: t`No listings for ${COLLECTION.name} in this window. Widen the window to see older days.`,
        }}
        height="tall"
        figure={{
          label: t`Lowest ask`,
          value: ready ? f.number(last.floor, { minimumFractionDigits: 2 }) : null,
          unit: 'SOL',
          delta: ready
            ? {
                value: signed(
                  change,
                  f.percent(Math.abs(change / first.floor), { maximumFractionDigits: 2 }),
                ),
                polarity: 'up-good',
                label: t`vs ${sol(first.floor)}`,
              }
            : { value: '', polarity: 'neutral', label: '' },
          period: ready ? t`${signed(change, sol(Math.abs(change)))} ${past[window]}` : '',
          facts: ready
            ? [
                f.money(last.floor * SOL_USD, 'USD'),
                t`Top bid ${sol(last.bid)}`,
                t`${f.percent((last.floor - last.bid) / last.floor, { maximumFractionDigits: 2 })} spread`,
              ]
            : ['', '', ''],
        }}
        strip={[
          {
            label: t`Volume`,
            value: ready ? f.number(volume, { maximumFractionDigits: 1 }) : null,
            unit: 'SOL',
            sub: ready ? f.money(volume * SOL_USD, 'USD', { notation: 'compact' }) : '',
          },
          {
            label: t`Sales`,
            value: ready ? sales : null,
            sub: ready ? t`Avg ${sol(volume / sales)}` : '',
          },
          {
            label: t`Avg spread`,
            value: ready ? f.percent(avgSpread, { maximumFractionDigits: 2 }) : null,
            sub: t`Floor to top bid`,
          },
          {
            label: t`Off high`,
            value:
              ready && high !== undefined
                ? signed(
                    last.floor - high.floor,
                    f.percent(Math.abs(last.floor / high.floor - 1), { maximumFractionDigits: 2 }),
                  )
                : null,
            sub:
              ready && high !== undefined
                ? t`High ${sol(high.floor)} on ${f.date(high.at, 'day')}`
                : '',
          },
        ]}
        footer={{
          line: [
            t`Lowest ask across ${COLLECTION.marketplaces} marketplaces`,
            `SOL ${f.money(SOL_USD, 'USD')}`,
          ],
          end: { label: t`Updated`, value: f.relative(AS_OF, NOW), mono: true },
        }}
        chart={(box) =>
          drawn === undefined ? null : (
            <CartesianChart
              label={t`Floor price and top bid of ${COLLECTION.name}, ${past[window]}, with the spread between them and the ${sol(ALERT)} alert`}
              data={drawn}
              x={{ value: (d) => d.at }}
              y={{
                side: 'right',
                ticks: 4,
                format: (v) => f.number(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                domain: ([lo, hi]) => [
                  Math.min(lo, ALERT) - (hi - lo) / 10,
                  Math.max(hi, ALERT) + (hi - lo) / 10,
                ],
              }}
              refLines={[{ value: ALERT, color: COLOR.compare, dashed: true, onAxis: true }]}
              series={series}
              tooltip={{
                rows: (d) =>
                  d.cross
                    ? []
                    : [
                        {
                          label: t`Spread`,
                          value: `${sol(d.floor - d.bid, 3)}, ${f.percent((d.floor - d.bid) / d.floor, { maximumFractionDigits: 2 })}`,
                        },
                        { label: t`Sales`, value: f.number(d.sales) },
                        { label: t`Volume`, value: sol(d.volume, 1) },
                      ],
              }}
              height={box.height}
            />
          )
        }
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/floor-price')({
  staticData: { title: label(msg`Floor price`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: FloorPriceRoute,
})
