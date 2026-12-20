/*!
 * The threshold rule (the highest one the value reaches sets the tone and names the state), the
 * `max` floor, the 270 degree sweep and the meter ARIA wiring follow uiarc's
 * `registry/components/gauge/gauge.tsx`, under its licence:
 *
 * MIT License
 *
 * Copyright (c) 2026 Elia Kuratli
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
/**
 * `Gauge` — one value on a 270 degree ring, on the engine's own polar composition (a track arc, a
 * value arc and the figure as radial text). Over it: named threshold bands and the meter semantics.
 */
import { polar, radialArc, radialText } from '@tanstack/charts/polar'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import type { StoredChartSpec } from '@tanstack/charts/types/core'
import { useCallback, useId, useMemo } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { useFormat } from '../../core/format'
import { charts } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import { toneColor } from '../../core/phase'
import type { Empty } from '../../core/phase'
import type { Phase, QueryStateLike, Tone } from '../../core/ports'
import { useCoarsePointer } from '../../common/use-media-query'
import { EXACT_DIGITS } from '../../format/shared'
import { HEIGHT_MIN } from '../box'
import type { ChartName } from '../contract'
import type { CartesianDefinition } from '../core/compile'
import { CHART_THEME, CV } from '../core/theme'
import { ChartEngine, idPrefixOf } from '../host'
import { measure } from '../label-widths'
import { ChartPlaceholder, resolveChartState } from '../state'
import { toChartState } from './cartesian-adapt'

/** One named band of the scale: it starts at `from` and runs to the next band's. */
export type GaugeThreshold = {
  /** The first value of the band, in the scale's unit. */
  from: number
  /** The ring's color while the value is in the band. */
  tone: Tone
  /** The band's name ("Healthy"), printed under the figure and said with the value. */
  label: string
}

type GaugeBase = {
  /** The reading. `null`, `undefined` or a non-finite number prints the empty line. */
  value: number | null | undefined
  /** The start of the ring. Default 0. */
  min?: number | undefined
  /** The end of the ring. Default 100; a `max` not above `min` counts as `min + 1`. */
  max?: number | undefined
  /** One muted line under the ring ("of the weekly budget"). */
  detail?: string | undefined
  /** The ring's color where no threshold is reached. Default `neutral`. */
  tone?: Tone | undefined
  /** Named bands, in any order: the highest `from` the value reaches sets tone and state word. */
  thresholds?: readonly GaugeThreshold[] | undefined
  /** Writes the figure. Default: every digit, in the provider's locale. */
  format?: ((v: number) => string) | undefined
  /** A pixel height, or `'fill'` for the parent's height. Default: the chart height of the width. */
  height?: number | 'fill' | undefined
  /** The load state, as on every data part: a `Phase` or a query result. */
  phase?: Phase | QueryStateLike | undefined
  /** The measured-empty state once the query settled; `cause` is the line the chart prints. */
  empty?: Empty | null | undefined
}

export type GaugeProps = GaugeBase & ChartName

const MARK_ID = 'basalt-gauge'
/** The sweep: 270 degrees, symmetric around 12 o'clock, open at the bottom. */
const START = -Math.PI * 0.75
const END = Math.PI * 0.75
/** The arc's height in radii: one above the center, cos 45 degrees below it. */
const RING_HEIGHT = 1 + Math.SQRT1_2
/** Room around the ring, px. */
const INSET = 2
/** The hole, as a share of the ring's radius. */
const HOLE = 0.82
const ROUND = 999
const FIGURE_MIN = 16
const FIGURE_MAX = 40
const FIGURE_SHARE = 0.4
const WORD_SIZE = 13
const WORD_GAP = 4
/** The share of the hole's width a line of text may take before it shrinks. */
const TEXT_ROOM = 0.86
const TRACK = 'var(--basalt-selected)'
const wrapStyle: CSSProperties = { display: 'flex', flexDirection: 'column', minWidth: 0 }
const fillStyle: CSSProperties = {
  ...wrapStyle,
  position: 'relative',
  height: '100%',
  minHeight: HEIGHT_MIN,
}
const meterStyle: CSSProperties = { display: 'flex', flexDirection: 'column', flex: '1 1 0%' }
const detailStyle: CSSProperties = {
  margin: 0,
  textAlign: 'center',
  color: CV.axis,
  fontSize: 'var(--basalt-text-xs)',
}
const hiddenDetailStyle: CSSProperties = { ...detailStyle, visibility: 'hidden' }

/**
 * `size`, or what of it lets `text` fit `room`. Measured with the table the host measures with, so
 * the server picture picks the same size.
 */
function fitted(text: string, size: number, room: number): number {
  const wide = measure(text, size, 600)
  return wide > room && wide > 0 ? (size * room) / wide : size
}

type Slice = { key: string; startAngle: number; endAngle: number }
type Line = { key: string; text: string; size: number; weight: number; ink: string; dy: number }

/**
 * Gauge draws one value on a fixed scale as a ring open at the bottom, with the figure in the middle.
 * With `thresholds`, the current band's name stands under the figure, so a verdict is never color
 * alone. The ring and the meter's value stop at `min` and `max`; the figure keeps the true number.
 * Screen readers get the whole chart as one `meter`, named by `label`, reading the figure and band. It
 * takes no pointer or keys: everything is printed on it.
 *
 * @useWhen one reading against a fixed scale is a card's whole answer, such as a score or a load
 * @neverWhen several values sit side by side or in a table row (use Meter), the value is progress toward a goal (use Progress) or the trend is the answer (use Sparkline)
 * @instead Meter, Progress, StatCard
 * @example
 * <Gauge
 *   label="Training load"
 *   value={72}
 *   thresholds={[
 *     { from: 0, tone: 'good', label: 'Healthy' },
 *     { from: 70, tone: 'warn', label: 'Watch' },
 *     { from: 90, tone: 'bad', label: 'Critical' },
 *   ]}
 * />
 */
export function Gauge(props: GaugeProps): ReactElement {
  const t = useMessages(charts)
  const {
    label,
    value,
    min = 0,
    max = 100,
    detail,
    tone = 'neutral',
    thresholds,
    format: ownFormat,
    height,
    phase,
    empty,
  } = props
  const numbers = useFormat()
  const exact = useCallback((v: number) => numbers.number(v, EXACT_DIGITS), [numbers])
  const format = ownFormat ?? exact
  const coarse = useCoarsePointer()
  const chartId = useId()
  const detailId = useId()

  const top = max > min ? max : min + 1
  const read = typeof value === 'number' && Number.isFinite(value) ? value : null
  const clamped = read === null ? min : Math.min(top, Math.max(min, read))
  const share = (clamped - min) / (top - min)
  const band = thresholds?.reduce<GaugeThreshold | undefined>(
    (best, next) =>
      clamped >= next.from && (best === undefined || next.from > best.from) ? next : best,
    undefined,
  )
  const shown = band?.tone ?? tone
  const figure = read === null ? '' : format(read)
  const word = band?.label

  const definition = useMemo<CartesianDefinition>(() => {
    // The ink of a word: `accent` as text is the brand ink, not the brand fill.
    const wordInk = shown === 'accent' ? CV.brand : toneColor(shown)
    return {
      chart: ({ width, height: tall }): StoredChartSpec => {
        const radius = Math.max(0, Math.min(width / 2, tall / RING_HEIGHT) - INSET)
        // The arc's own box, not its circle, sits in the middle of the chart's.
        const center = (tall - radius * RING_HEIGHT) / 2 + radius
        const wanted = Math.min(FIGURE_MAX, Math.max(FIGURE_MIN, radius * FIGURE_SHARE))
        const room = 2 * radius * HOLE * TEXT_ROOM
        const size = fitted(figure, wanted, room)
        const lines: Line[] = [
          { key: 'figure', text: figure, size, weight: 600, ink: CV.ink, dy: 0 },
        ]
        if (word !== undefined) {
          const dy = size / 2 + WORD_GAP + WORD_SIZE / 2
          const small = fitted(word, WORD_SIZE, room)
          lines.push({ key: 'word', text: word, size: small, weight: 600, ink: wordInk, dy })
        }
        const arc = (slice: Slice, fill: string) =>
          radialArc([slice], {
            id: `${MARK_ID}:${slice.key}`,
            key: 'key',
            innerRadius: radius * HOLE,
            outerRadius: radius,
            cornerRadius: ROUND,
            fill,
          })
        return {
          marks: [
            polar({
              id: MARK_ID,
              scales: {
                angle: { scale: scaleLinear().domain([0, 1]) },
                radius: { scale: scaleLinear().domain([0, 1]) },
              },
              marks: [
                arc({ key: 'track', startAngle: START, endAngle: END }, TRACK),
                // A value at `min` draws the track alone, not a sliver at its start.
                ...(share > 0
                  ? [
                      arc(
                        {
                          key: 'value',
                          startAngle: START,
                          endAngle: START + (END - START) * share,
                        },
                        toneColor(shown),
                      ),
                    ]
                  : []),
                ...lines.map((line) =>
                  radialText([line], {
                    id: `${MARK_ID}:${line.key}`,
                    key: 'key',
                    angle: 0,
                    radius: 0,
                    text: 'text',
                    fontSize: line.size,
                    fontWeight: line.weight,
                    fill: line.ink,
                    dy: line.dy,
                  }),
                ),
              ],
            }),
          ],
          scales: { x: null, y: null },
          guides: false,
          // A taller top margin moves the circle's center down to where the arc is centered.
          margin: { top: Math.max(0, 2 * center - tall), right: 0, left: 0, bottom: 0 },
          theme: CHART_THEME,
        }
      },
      tooltip: false,
      focusRing: false,
      keyboard: false,
    }
  }, [share, shown, figure, word])

  const loading = toChartState(phase, empty)
  // Settled data with no reading prints the chart layer's empty line, never an empty ring.
  const state =
    resolveChartState(loading) === null && read === null
      ? { empty: t('charts.nothingPlotted') }
      : loading
  if (resolveChartState(state) !== null) {
    return (
      <div data-basalt-chart="" style={height === 'fill' ? fillStyle : wrapStyle}>
        <ChartPlaceholder state={state} height={height} ghost="band" />
        {/* The line keeps its room, so the part is as tall before the reading as with it. */}
        {detail !== undefined && (
          <p aria-hidden="true" style={hiddenDetailStyle}>
            {detail}
          </p>
        )}
      </div>
    )
  }
  return (
    <div data-basalt-chart="" style={height === 'fill' ? fillStyle : wrapStyle}>
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <meter> draws its own bar and never its children, and the ring is the content
        role="meter"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={top}
        aria-valuenow={clamped}
        aria-valuetext={word === undefined ? figure : `${figure}, ${word}`}
        aria-describedby={detail === undefined ? undefined : detailId}
        style={height === 'fill' ? meterStyle : undefined}
      >
        <ChartEngine
          definition={definition}
          ariaLabel={label}
          height={height}
          idPrefix={idPrefixOf(chartId)}
          coarse={coarse}
        />
      </div>
      {detail !== undefined && (
        <p id={detailId} style={detailStyle}>
          {detail}
        </p>
      )}
    </div>
  )
}
