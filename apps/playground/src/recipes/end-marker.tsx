// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard, text } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import { BASALT } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'

// #region recipe:end-marker
export type Step = { at: Date; level: number }

/** A ringed marker on the last point (the line's), and its value written beside it (a custom series). */
export function endMarked(steps: readonly Step[], color: SeriesColor): Series<Step>[] {
  const last = steps.at(-1)
  const isLast = (s: Step): boolean => s === last
  return [
    {
      mark: 'line',
      key: 'level',
      label: 'Battery',
      color,
      y: (s) => s.level,
      getMarker: (s) => (isLast(s) ? { r: 4 } : null),
    },
    {
      mark: 'custom',
      key: 'end',
      label: 'Last value',
      color,
      swatch: 'dot',
      legend: false,
      tooltip: false,
      y: (s) => (isLast(s) ? s.level : null),
      draw: ({ rows, ink }) => [
        text(rows, {
          x: (s) => s.at,
          y: (s) => s.level,
          text: (s) => `${s.level} %`,
          dx: -6,
          dy: 14,
          anchor: 'end',
          fill: ink(),
          fontSize: BASALT.text.micro,
        }),
      ],
    },
  ]
}
// #endregion

/** Reference 20's EV charger: the planned charge tonight, the full battery marked and named at its end. */
export function ChargePlan({
  steps,
  color,
}: {
  steps: readonly Step[]
  color: SeriesColor
}): ReactElement {
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="EV charger"
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      subtitle="tonight, plan over price"
      figure={{ value: steps[0]?.level ?? null, unit: '%' }}
      // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
      footer={[{ label: 'Ready', value: '07:00', mono: true }]}
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
          label="Battery level planned tonight, charging from midnight to three, full by seven"
          data={steps}
          x={{ value: (s) => s.at }}
          y={{ side: 'right', domain: [0, 100], ticks: [0, 62, 100] }}
          series={endMarked(steps, color)}
          height={box.height}
        />
      )}
    />
  )
}
