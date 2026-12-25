/**
 * The one hatching of the timelines (`BandStrip`'s hatched absence, `IntervalTrack`'s hatched
 * series): thin diagonal lines in a color on a pale ground, "waiting" beside solid "work". The chart
 * paints it as an SVG pattern kept beside the engine's svg, the legend swatch as the CSS gradient of
 * the same stripes. Both print: a pattern is part of the picture, and the swatch states
 * `print-color-adjust`.
 */
import type { CSSProperties, ReactElement } from 'react'

/** One period and its line, px: at the least mark width (6) a span still shows a whole line. */
const PERIOD = 4
const LINE = 1.5

export type Hatch = { id: string; color: string; ground: string }

export const hatchUrl = (id: string): string => `url(#${id})`

export const hatchCss = (color: string, ground: string): string =>
  `repeating-linear-gradient(135deg, ${color} 0 ${LINE}px, ${ground} ${LINE}px ${PERIOD}px)`

// Out of flow and unsized, never `display: none`: a pattern in a hidden subtree does not paint.
const HOLDER: CSSProperties = { position: 'absolute', overflow: 'hidden' }

export function HatchDefs({ hatches }: { hatches: readonly Hatch[] }): ReactElement | null {
  if (hatches.length === 0) return null
  return (
    <svg aria-hidden focusable="false" width={0} height={0} style={HOLDER}>
      <defs>
        {hatches.map((h) => (
          <pattern
            key={h.id}
            id={h.id}
            width={PERIOD}
            height={PERIOD}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width={PERIOD} height={PERIOD} style={{ fill: h.ground }} />
            <rect width={LINE} height={PERIOD} style={{ fill: h.color }} />
          </pattern>
        ))}
      </defs>
    </svg>
  )
}
