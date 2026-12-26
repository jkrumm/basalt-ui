// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard, areaY } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import { alpha } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'

// #region recipe:horizon
export type Sample = { at: Date; value: number }

/** Ink over the surface of each band: the bands lie over each other, so a taller value reads darker. */
const SHADES = [0.3, 0.4, 0.5] as const

/** Band `band` of a value: what rises above `band` steps, held between 0 and one step. Below zero is 0. */
export function fold(value: number, band: number, step: number): number {
  return Math.min(Math.max(value - band * step, 0), step)
}

/** One measure as three custom series, one per band; set the chart's y domain to `[0, step]`. */
export function horizon(color: SeriesColor, step: number): Series<Sample>[] {
  return SHADES.map((shade, band): Series<Sample> => ({
    mark: 'custom',
    key: `band-${band}`,
    label: 'Value',
    color,
    swatch: 'band',
    legend: false,
    // Only the first band speaks in the tooltip, and it reads the true value, not its fold.
    ...(band === 0 ? { format: (_: number, s: Sample) => String(s.value) } : { tooltip: false }),
    y: (s) => fold(s.value, band, step),
    draw: ({ rows, ink }) => [
      areaY(rows, {
        x: (s) => s.at,
        y1: 0,
        y2: (s) => fold(s.value, band, step),
        fill: alpha(ink(), shade),
      }),
    ],
  }))
}
// #endregion

/** A week of hourly load, in steps of 25: up to 75 folds into three bands. */
export function seedLoad(): Sample[] {
  return Array.from({ length: 168 }, (_, h) => ({
    at: new Date(Date.UTC(2026, 11, 14, h)),
    value: Math.max(0, 40 + 30 * Math.sin(h / 5) + 25 * Math.sin(h / 17) - (h % 24 < 6 ? 30 : 0)),
  }))
}

const LOAD_STEP = 25

/** A row of one series folded into three bands, in a short card: the bands fill the card, with the true value in the tooltip. */
export function LoadRow(props: { samples: readonly Sample[]; color: SeriesColor }): ReactElement {
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Load"
      height="short"
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
          label="Load per hour over a week, folded into three bands of 25"
          data={props.samples}
          x={{ value: (s) => s.at }}
          y={{ domain: [0, LOAD_STEP] }}
          axes="none"
          series={horizon(props.color, LOAD_STEP)}
          height={box.height}
        />
      )}
    />
  )
}
