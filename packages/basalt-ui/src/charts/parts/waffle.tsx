/*!
 * The color law and the legend with shares follow uiarc's
 * `registry/components/waffle-chart/waffle-chart.tsx`, under its licence:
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
 * `Waffle` — parts of a total as countable cells, on the engine's own `waffleY` mark (cells, packing
 * and cumulative rounding are the engine's). Over it: one accent category, neutral steps for the long
 * tail that alternate solid and framed cells, a legend with each share and dimming around the focus.
 */
import type { StoredChartSpec, ChartPoint } from '@tanstack/charts/types/core'
import { waffleY } from '@tanstack/charts/waffle'
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'
import { useFormat } from '../../core/format'
import type { FocusSource } from '../../core/focus-store'
import { charts } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import type { Empty } from '../../core/phase'
import type { Phase, QueryStateLike } from '../../core/ports'
import { useCoarsePointer } from '../../common/use-media-query'
import { EXACT_DIGITS } from '../../format/shared'
import { alpha } from '../../tokens'
import { HEIGHT_MIN } from '../box'
import type { ChartName } from '../contract'
import type { CartesianDefinition } from '../core/compile'
import { engineRow } from '../core/compile'
import { engineTooltip } from '../core/cursor'
import { cardPortal } from '../core/portal'
import { CHART_THEME, CV, DIMMED } from '../core/theme'
import { engineFocusHandler, useFocusHandle } from '../focus'
import { ChartEngine, idPrefixOf } from '../host'
import { ChartLegend } from '../legend'
import { ChartPlaceholder, resolveChartState } from '../state'
import type { ChartSeries } from '../types'
import { toChartState } from './cartesian-adapt'

type WaffleBase<D> = {
  /** The categories, one per row, in the order they fill the grid and the legend lists them. */
  data: readonly D[]
  /** A category's identity: `accent` names it, focus and motion follow it. */
  id: (d: D) => string
  /** The category's name in the legend and the tooltip. */
  name: (d: D) => string
  /** The category's size; `null`, zero or a negative number draws no cell. */
  value: (d: D) => number | null
  /**
   * The id of the category in the first series color. Default: the first row. `null`: none, every
   * category takes a neutral step.
   */
  accent?: string | null | undefined
  /** The value of one cell. Default: a hundredth of the total, so a cell is one percent. */
  unit?: number | undefined
  /** Cells per row. Default 10. */
  columns?: number | undefined
  /** Writes the values in the tooltip. Default: every digit, in the provider's locale. */
  format?: ((v: number) => string) | undefined
  /** `useChartFocus(data, …)`: the hovered or arrowed category focuses its datum, the others dim. */
  focus?: FocusSource<D> | undefined
  /** A pixel height, or `'fill'` for the parent's height. Default: the chart height of the width. */
  height?: number | 'fill' | undefined
  /** The load state, as on every data part: a `Phase` or a query result. */
  phase?: Phase | QueryStateLike | undefined
  /** The measured-empty state once the query settled; `cause` is the line the chart prints. */
  empty?: Empty | null | undefined
}

export type WaffleProps<D> = WaffleBase<D> & ChartName

const MARK_ID = 'basalt-waffle'
const COLUMNS = 10
/** Cells of a whole total when `unit` is omitted. */
const CELLS = 100
const GAP = 2
const RADIUS = 2
/** The accent's series color, then the three the next categories take. */
const ACCENT = 'var(--basalt-chart-1)'
const SERIES = ['var(--basalt-chart-2)', 'var(--basalt-chart-3)', 'var(--basalt-chart-4)'] as const
/**
 * The ink share over the surface of each neutral step, repeating: a solid fill and a frame by turns. A
 * frame is a 1 px line, so it holds more ink than a fill: uiarc's 20 and 14 percent do not show as one.
 */
const SHADES = [40, 60, 30, 40] as const
const noneHidden: ReadonlySet<string> = new Set()
const noop = (): void => {}
const fillStyle: CSSProperties = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: HEIGHT_MIN,
}

/** A category's color, and whether its cells are framed rather than solid. */
export type WafflePaint = { color: string; framed: boolean }

/**
 * The paint of each category id, in row order: the accent takes the first series color, the next
 * three the following ones and the rest a neutral step, every other one framed, so two neutrals are
 * not told by lightness alone. `accent: null` leaves every category neutral.
 */
export function wafflePaints(
  ids: readonly string[],
  accent: string | null | undefined,
): ReadonlyMap<string, WafflePaint> {
  const chosen = accent === undefined ? ids[0] : accent
  let series = 0
  let neutral = 0
  return new Map(
    ids.map((id): [string, WafflePaint] => {
      if (id === chosen) return [id, { color: ACCENT, framed: false }]
      const next = chosen === null ? undefined : SERIES[series++]
      if (next !== undefined) return [id, { color: next, framed: false }]
      const step = neutral++
      const share = SHADES[step % SHADES.length]
      const color = `color-mix(in srgb, ${CV.ink} ${share}%, ${CV.surface})`
      return [id, { color, framed: step % 2 === 1 }]
    }),
  )
}

/**
 * Parts of a total as countable cells. By default there are a hundred cells, so one cell is one
 * percent, ten in a row, filled from the bottom left in the order of `data`. Cumulative rounding
 * makes the cells always add up to the whole, so a category may differ by one cell from its own
 * rounded share; a share too small for a cell draws none but stays in the legend, and a value of
 * zero or below draws nothing. The accent category takes the first series color, the next three the
 * following series colors, and every further one a neutral step, alternating solid and framed cells.
 * The legend under the grid and the chart's spoken name list every category with its share. Pointing
 * at a cell dims the other categories and shows the value, and the chart is one tab stop whose arrow
 * keys step through the drawn categories.
 *
 * `id`, `name` and `value` need a stable identity (module scope or memoized) to spare the work: a new
 * function every render rebuilds the chart on each pass.
 *
 * @useWhen a few parts of one total should be countable, such as who holds what of a hundred
 * @neverWhen there are more than about eight parts (use a Treemap or a BarList), the values change over time (use Bars) or exact values matter more than the share (use a table)
 * @instead BarList, Treemap, Bars
 */
export function Waffle<D>(props: WaffleProps<D>): ReactElement {
  const t = useMessages(charts)
  const {
    label,
    data,
    id,
    name,
    value,
    accent,
    unit,
    columns = COLUMNS,
    format: ownFormat,
    height,
    phase,
    empty,
  } = props
  // The part reads the focus itself, so the page that holds the scope never renders for a hover.
  const focus = useFocusHandle(props.focus)
  // Without `focus` the chart keeps the focused category's id itself: it still dims.
  const [own, setOwn] = useState<string | null>(null)
  const numbers = useFormat()
  const exact = useCallback((v: number) => numbers.number(v, EXACT_DIGITS), [numbers])
  const format = ownFormat ?? exact
  const coarse = useCoarsePointer()
  const chartId = useId()

  const model = useMemo(() => {
    const size = (d: D): number => {
      const n = value(d)
      return n !== null && Number.isFinite(n) && n > 0 ? n : 0
    }
    const drawn = data.filter((d) => size(d) > 0)
    const total = drawn.reduce((sum, d) => sum + size(d), 0)
    return { size, drawn, total, paints: wafflePaints(data.map(id), accent) }
  }, [data, id, value, accent])
  const { size, drawn, total, paints } = model
  const shareOf = (d: D): string => numbers.percent(total > 0 ? size(d) / total : 0)
  const focused = focus === undefined ? (drawn.find((d) => id(d) === own) ?? null) : focus.datum

  const definition = useMemo<CartesianDefinition>(() => {
    const paintOf = (d: D): WafflePaint & { shown: string } => {
      const paint = paints.get(id(d)) as WafflePaint
      const dim = focused !== null && focused !== d
      return { ...paint, shown: dim ? alpha(paint.color, DIMMED) : paint.color }
    }
    const mark =
      drawn.length === 0
        ? undefined
        : waffleY(drawn, {
            id: MARK_ID,
            y: model.size,
            key: id,
            unit: unit ?? total / CELLS,
            round: true,
            columns,
            gap: GAP,
            radius: RADIUS,
            fill: (d) => (paintOf(d).framed ? 'transparent' : paintOf(d).shown),
            stroke: (d) => (paintOf(d).framed ? paintOf(d).shown : 'none'),
            strokeWidth: 1,
          })
    const content = (points: readonly ChartPoint[]) => {
      const d = points[0]?.datum as D | undefined
      if (d === undefined) return { rows: [] }
      const share = numbers.percent(model.size(d) / (model.total || 1))
      return {
        title: name(d),
        rows: [
          {
            label: t('charts.value'),
            value: `${format(model.size(d))} · ${share}`,
            color: (paints.get(id(d)) as WafflePaint).color,
          },
        ].map(engineRow),
      }
    }
    const tooltipOptions = {
      use: engineTooltip,
      portal: cardPortal('card'),
      placement: ['top', 'bottom'] as const,
      content,
    }
    return {
      chart: (): StoredChartSpec => ({
        marks: mark ? [mark] : [],
        scales: { x: null, y: null },
        guides: false,
        margin: { top: 0, right: 0, left: 0, bottom: 0 },
        theme: CHART_THEME,
      }),
      tooltip: tooltipOptions,
      // The rest dims around the focused category; the engine's dot would sit on one of its cells.
      focusRing: false as const,
    }
  }, [model, drawn, total, paints, focused, id, name, unit, columns, format, numbers, t])

  // The engine reports its category again after every rebuild; only a move may take the focus.
  const reported = useRef<string | null>(null)
  const keyed = useRef(false)
  const onFocusDatum = useCallback(
    (datum: unknown): void => {
      const d = datum as D | null
      const key = d === null ? null : id(d)
      if (key === reported.current) return
      reported.current = key
      if (focus === undefined) setOwn(key)
      else engineFocusHandler(focus, () => keyed.current)?.(d)
    },
    [focus, id],
  )
  // The engine lets go of an arrowed category only when focus leaves the chart, so Escape says it left.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // With nothing focused Escape is not ours: it reaches the dialog or popover around the chart.
    if (event.key !== 'Escape' || focused === null) return
    event.preventDefault()
    event.stopPropagation()
    event.target.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  }

  // Legend-only series (`getValue` is always null).
  const legend: ChartSeries<D>[] = data.map((d) => {
    const paint = paints.get(id(d)) as WafflePaint
    return {
      key: id(d),
      label: name(d),
      color: paint.color,
      mark: paint.framed ? 'hollow' : 'bar',
      legendValue: shareOf(d),
      getValue: () => null,
    }
  })
  const spoken =
    total > 0
      ? t(
          'charts.seriesCategories',
          label,
          numbers.list(data.map((d) => `${name(d)} ${shareOf(d)}`)),
        )
      : label

  const loading = toChartState(phase, empty)
  // Settled data with nothing to count prints the chart layer's empty line, never a blank grid.
  const state =
    resolveChartState(loading) === null && total === 0
      ? { empty: t('charts.nothingPlotted') }
      : loading
  const resolved = resolveChartState(state)
  const wrapStyle = height === 'fill' ? fillStyle : undefined
  return (
    <div data-basalt-chart="" style={wrapStyle}>
      {resolved === null ? (
        // The svg inside is the tab stop; this only hears its Escape.
        <div
          role="presentation"
          onKeyDown={onKeyDown}
          onKeyDownCapture={() => (keyed.current = true)}
          // Tab enters the chart with no key press inside it.
          onFocusCapture={() => (keyed.current = true)}
          onPointerMoveCapture={() => (keyed.current = false)}
          style={height === 'fill' ? fillStyle : undefined}
        >
          <ChartEngine
            definition={definition}
            ariaLabel={spoken}
            height={height}
            idPrefix={idPrefixOf(chartId)}
            coarse={coarse}
            onFocusDatum={onFocusDatum}
          />
          {focus?.live}
        </div>
      ) : (
        <ChartPlaceholder state={state} height={height} ghost="grid" />
      )}
      <ChartLegend
        series={legend}
        hidden={noneHidden}
        mode="chips"
        groups={false}
        toggle={false}
        onToggle={noop}
        onHighlight={noop}
        concealed={resolved !== null}
      />
    </div>
  )
}
