import { useFormat } from 'basalt-ui'
// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:threshold-recolor
export type Price = { at: Date; floor: number }

/** The rows with a point added where the line crosses `at`: both halves end on it, so they join. */
export function crossings(rows: readonly Price[], at: number): Price[] {
  return rows.flatMap((b, i) => {
    const a = rows[i - 1]
    if (a === undefined || (a.floor - at) * (b.floor - at) >= 0) return [b]
    const t = (at - a.floor) / (b.floor - a.floor)
    return [{ at: new Date(a.at.getTime() + t * (b.at.getTime() - a.at.getTime())), floor: at }, b]
  })
}

/** One line as two series: at or above the alert in the measure color, at or below it in the breach color. */
export const splitAt = (
  alert: number,
  measure: SeriesColor,
  breach: SeriesColor,
): Series<Price>[] => [
  {
    mark: 'line',
    key: 'floor',
    label: 'Floor',
    color: measure,
    y: (p) => (p.floor >= alert ? p.floor : null),
  },
  {
    mark: 'line',
    key: 'below',
    label: 'Below alert',
    color: breach,
    y: (p) => (p.floor <= alert ? p.floor : null),
  },
]
// #endregion

type Colors = { measure: SeriesColor; breach: SeriesColor; rule: SeriesColor }

/** Reference 17's recolor: the floor turns red on the days it is under the alert. */
export function BelowAlert(props: {
  prices: readonly Price[]
  alert: number
  colors: Colors
}): ReactElement {
  const { prices, alert, colors } = props
  const f = useFormat()
  const below = prices.filter((p) => p.floor < alert).length
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Floor against the alert"
      // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
      subtitle={`days under ${f.number(alert, { digits: 2 })} ETH in red`}
      figure={{ value: below, unit: 'days below' }}
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
          label={`Floor price, drawn in red on the days it is under the ${alert} alert`}
          data={crossings(prices, alert)}
          x={{ value: (p) => p.at }}
          y={{ domain: ([lo, hi]) => [lo - (hi - lo) / 10, hi + (hi - lo) / 10] }}
          refLines={[
            // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
            { value: alert, color: colors.rule, dashed: true, label: 'Alert', onAxis: true },
          ]}
          series={splitAt(alert, colors.measure, colors.breach)}
          height={box.height}
        />
      )}
    />
  )
}
