import { type Format, useFormat } from 'basalt-ui'
// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard, link } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:lollipop
export type Objective = { name: string; left: number }
const percent = (f: Format, v: number): string =>
  f.percent(v, { digits: 1, signDisplay: 'exceptZero' })

/** Dots that carry their status, on stems a custom series draws from zero. */
export const lollipop = (f: Format, dots: SeriesColor, stems: SeriesColor): Series<Objective>[] => [
  {
    mark: 'custom',
    key: 'stems',
    label: 'Stems',
    color: stems,
    swatch: 'line',
    legend: false,
    tooltip: false,
    y: (o) => o.left,
    draw: ({ rows, ink }) => [
      link(rows, {
        x1: (o) => o.name,
        x2: (o) => o.name,
        y1: () => 0,
        y2: (o) => o.left,
        stroke: (o) => ink(o),
      }),
    ],
  },
  {
    mark: 'dot',
    key: 'left',
    label: 'Budget left',
    color: dots,
    y: (o) => o.left,
    format: (v) => percent(f, v),
    // The common state keeps the series color; the two that need a hand take their tone.
    paint: (o) =>
      o.left < 0
        ? { tone: 'bad', label: 'Exhausted' }
        : o.left < 0.25
          ? { tone: 'warn', label: 'At risk' }
          : undefined,
  },
]
// #endregion

type Colors = { measure: SeriesColor; rule: SeriesColor }

/** Reference 11: error budget left per objective, lowest first, each dot in its state. */
export function BudgetLollipop(props: {
  objectives: readonly Objective[]
  colors: Colors
}): ReactElement {
  const { objectives, colors } = props
  const f = useFormat()
  const sorted = objectives.toSorted((a, b) => a.left - b.left)
  const spent = sorted.filter((o) => o.left < 0).length
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Budget index"
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      subtitle="error budget left per objective"
      figure={{ value: spent, unit: `of ${sorted.length} spent` }}
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
          label="Error budget left per objective, lowest first, colored by its state"
          data={sorted}
          x={{ value: (o) => o.name, ticks: [] }}
          y={{ format: (v) => percent(f, v), domain: [-1, 1] }}
          refLines={[{ value: 0, color: colors.rule }]}
          series={lollipop(f, colors.measure, colors.rule)}
          height={box.height}
        />
      )}
    />
  )
}
