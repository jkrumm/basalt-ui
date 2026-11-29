// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import type { CartesianChartProps, SeriesColor } from 'basalt-ui/charts'
import { BASALT, alpha } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'

// #region recipe:forecast-segment
export type Hour = { hour: number; price: number | null; forecast: number | null }
type Forecast = Required<Pick<CartesianChartProps<Hour>, 'zones' | 'refLines' | 'series'>>

/** Measured to now, forecast after: both series carry the hour now, so the line runs on dashed. */
export function forecast(
  now: number,
  cheap: readonly [number, number],
  color: SeriesColor,
  rule: SeriesColor,
): Forecast {
  return {
    zones: [
      { axis: 'x', from: cheap[0], to: cheap[1], fill: alpha(BASALT.brand, 0.08), label: 'cheap' },
    ],
    refLines: [{ value: now, axis: 'x', color: rule }],
    series: [
      { mark: 'line', key: 'price', label: 'Price', color, y: (h) => h.price, curve: 'stepAfter' },
      {
        mark: 'line',
        key: 'forecast',
        label: 'Forecast',
        color,
        y: (h) => h.forecast,
        curve: 'stepAfter',
        dash: true,
        weight: 'quiet',
      },
    ],
  }
}
// #endregion

type Colors = { measure: SeriesColor; rule: SeriesColor }
const hh = (h: number | Date | string): string => String(h).padStart(2, '0')

/** Reference 20's grid price: a step line to now, dashed after, the cheap hours a labelled band, the average a rule. */
export function GridPrice(props: {
  hours: readonly Hour[]
  now: number
  cheap: readonly [number, number]
  colors: Colors
}): ReactElement {
  const { hours, now, cheap, colors } = props
  const known = hours.flatMap((h) => (h.price === null ? [] : [h.price]))
  const mean = known.reduce((sum, v) => sum + v, 0) / known.length
  const parts = forecast(now, cheap, colors.measure, colors.rule)
  const average = {
    value: mean,
    color: colors.rule,
    dashed: true,
    label: 'avg',
    labelAt: 'start-above',
  } as const
  return (
    <ChartCard
      title="Grid price"
      subtitle="today, € per kWh"
      figure={{ value: known.at(-1)?.toFixed(2) ?? null, unit: '€/kWh' }}
      footer={[{ label: 'Average', value: `${mean.toFixed(2)} €/kWh` }]}
      chart={(box) => (
        <CartesianChart
          label="Grid price per hour today, measured to now and forecast after, with the cheap hours"
          data={hours}
          x={{ value: (h) => h.hour, ticks: [0, 6, 12, 18, 24], format: hh }}
          y={{ side: 'right', format: (v) => v.toFixed(2) }}
          zones={parts.zones}
          refLines={[...parts.refLines, average]}
          series={parts.series}
          height={box.height}
        />
      )}
    />
  )
}
