import { type Format, useFormat } from 'basalt-ui'
// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import type { CartesianChartProps, SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:band
export type Day = { at: Date; floor: number; bid: number }
type Colors = { measure: SeriesColor; compare: SeriesColor; rule: SeriesColor }
const eth = (f: Format, v: number): string => `${f.number(v, { digits: 2 })} ETH`
type SpreadProps = Pick<CartesianChartProps<Day>, 'y' | 'refLines' | 'series'>

/** The spread is a band series between the two prices; the one y axis stands on the right. */
export function spreadChart(f: Format, alert: number, c: Colors): SpreadProps {
  return {
    // The domain fits the prices with a tenth of their span each side: a price has no zero baseline.
    y: {
      side: 'right',
      ticks: 4,
      format: (v) => f.number(v, { digits: 2 }),
      domain: ([lo, hi]) => [lo - (hi - lo) / 10, hi + (hi - lo) / 10],
    },
    refLines: [{ value: alert, color: c.rule, dashed: true, onAxis: true }],
    series: [
      {
        mark: 'band',
        key: 'spread',
        label: 'Spread',
        color: c.measure,
        low: (d) => d.bid,
        high: (d) => d.floor,
      },
      {
        mark: 'line',
        key: 'floor',
        label: 'Floor',
        color: c.measure,
        y: (d) => d.floor,
        format: (v) => eth(f, v),
      },
      {
        mark: 'line',
        key: 'bid',
        label: 'Top bid',
        color: c.compare,
        y: (d) => d.bid,
        dash: true,
        weight: 'quiet',
      },
    ],
  }
}
// #endregion

/** Reference 17: the floor, the top bid and the spread between them, the alert written on the right axis. */
export function FloorSpread(props: {
  days: readonly Day[]
  alert: number
  colors: Colors
}): ReactElement {
  const { days, alert, colors } = props
  const f = useFormat()
  const last = days.at(-1)
  const spread =
    // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
    last === undefined ? null : { label: 'Spread', value: eth(f, last.floor - last.bid) }
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Floor price"
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      subtitle="lowest ask and top bid, 90 days"
      figure={{
        value: last === undefined ? null : f.number(last.floor, { digits: 3 }),
        unit: 'ETH',
      }}
      footer={[spread]}
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
          label="Floor price and top bid over 90 days, with the spread between them and the alert"
          data={days}
          x={{ value: (d) => d.at }}
          {...spreadChart(f, alert, colors)}
          height={box.height}
        />
      )}
    />
  )
}
