/**
 * What `Sparkline` and `MiniBars` share (docs/v3/concepts/charts-cards-kanban.md sections 3, 4): the
 * point rows, the pooling, the text alternative and the one frame that is a plain image with a name
 * until `axisLabels` makes it able to answer. Hand SVG and HTML on `./compile-spark.ts`; no
 * engine (S2, `docs/v3/spikes/charts-s2.md`); the tooltip is `./spark-tip.tsx`'s.
 */
import { useEffect, useId, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../cn'
import { NON_FINITE, useFormat } from '../format'
import type { Format } from '../format'
import { markTarget, pointMark, useMarkIndex, useMarkSpan } from '../mark-focus'
import type { ListFocus, Tone } from '../ports'
import type { MiniBarPoint, SparkPoint } from '../mark-types'
import { mark } from '../messages/mark'
import { plainMessages } from '../messages/use-messages'
import type { Translate } from '../messages/use-messages'
import { useText } from '../messages/use-text'
import { SparkTip } from './spark-tip'

/** The words a sparkline prints for a reader: its own and the shared ones. */
export type SparkText = Translate<typeof mark>

/** The label row under the plot, px. A box of height 72 is a 56 plot and this row. */
export const LABEL_ROW = 16
/** Air round a line's plot, px: the now dot and the stroke at the extremes stay inside the box. */
export const PLOT_INSET = 3
/** The densest a pooled line or bar series may draw (one point per pixel of a 480 px cell, halved). */
export const LINE_CAP = 240
export const BAR_CAP = 120
/** The glyph `offScaleMarks` draws past a bounded axis; a capped spark point takes the same. */
export const OFF_SCALE_CARET = '▲'
/** An end label under a reading that takes the whole label row: hidden, still holding its place. */
const SIDE_YIELDS = '@max-[18rem]:invisible'

/**
 * A point: its value, date and name, and `n`, its 1-based place in the series the page gave. A
 * toned item carries its tone and, optionally, the words its readout says in place of the value.
 */
export type Row = {
  v: number | null
  at: Date | null
  label: string | null
  n: number
  tone?: Tone | undefined
  text?: string | undefined
  /** A stacked item's two parts; `v` is then their sum. */
  parts?: { base: number; stack: number } | undefined
  /** The point was given `label: ''`: its readout adds no stamp. */
  unstamped?: boolean | undefined
}

const finite = (v: number | null): v is number => v !== null && Number.isFinite(v)

const toDate = (at: Date | number): Date | null => {
  const d = at instanceof Date ? at : new Date(at)
  return Number.isNaN(d.getTime()) ? null : d
}

/** A stacked item's value and parts: a gap with a stack stands on zero, a negative takes none. */
function stackedOf(value: number | null, stack: number | null): Pick<Row, 'v' | 'parts'> {
  const top = finite(stack) && stack > 0 ? stack : 0
  if (value === null && top === 0) return { v: finite(stack) ? 0 : null }
  if (value !== null && value < 0) return { v: value }
  return { v: (value ?? 0) + top, parts: { base: value ?? 0, stack: top } }
}

/** A non-finite value is a gap (`null`), never a zero. `stacked` adds each item's `stack` to it. */
export function toRows(series: readonly (SparkPoint | MiniBarPoint)[], stacked = false): Row[] {
  return series.map((p, i) => {
    if (typeof p === 'object' && p !== null) {
      const item = p as Exclude<MiniBarPoint, number | null>
      const value = finite(item.value ?? null) ? (item.value as number) : null
      return {
        ...(stacked && item.stack !== undefined ? stackedOf(value, item.stack) : { v: value }),
        at: item.at === undefined ? null : toDate(item.at),
        label: item.label === undefined || item.label === '' ? null : item.label,
        // `label: ''`: the point's `text` carries its own stamp, so none is added.
        unstamped: item.label === '',
        n: i + 1,
        tone: item.tone,
        text: item.text === undefined || item.text === '' ? undefined : item.text,
      }
    }
    return { v: finite(p) ? p : null, at: null, label: null, n: i + 1 }
  })
}

const GAP = (from: Row | undefined): Row => ({
  v: null,
  at: from?.at ?? null,
  label: null,
  n: from?.n ?? 0,
})

/** The rows of a run of finite values that hold its peak and its dip, in order. */
function peaks(run: readonly Row[]): Row[] {
  if (run.length <= 2) return [...run]
  let lo = 0
  let hi = 0
  run.forEach((r, i) => {
    if ((r.v as number) < (run[lo]!.v as number)) lo = i
    if ((r.v as number) > (run[hi]!.v as number)) hi = i
  })
  return lo === hi ? [run[lo]!] : [run[Math.min(lo, hi)]!, run[Math.max(lo, hi)]!]
}

/**
 * Self-pooling: a series longer than `cap` keeps, per bucket, the peak and the dip of a line (the
 * value furthest from zero of a bar) and every gap, so a spike survives and a gap is never closed.
 * A series within its cap comes back untouched.
 */
export function pool(
  rows: readonly Row[],
  cap: number,
  kind: 'line' | 'bar',
  /** A bar that must survive its bucket (an exception tone), whatever its size. */
  stands: (row: Row) => boolean = () => false,
  /** The `n` of the one item whose bar is its bucket's, before any exception (the highlighted one). */
  keep?: number,
): readonly Row[] {
  if (rows.length <= cap) return rows
  // A line keeps one place of its cap for the series' own last point, which the now dot sits on.
  const buckets = kind === 'line' ? Math.floor((cap - 1) / 2) : cap
  const size = rows.length / buckets
  const out: Row[] = []
  const push = (r: Row): void => {
    if (r.v === null && out.at(-1)?.v === null) return
    out.push(r)
  }
  // A line's contract: it keeps the series' own last value, which the now dot sits on, whatever
  // follows it. The row ends its run, so keeping it after the run's peaks keeps the order.
  const tail = rows.findLast((r) => finite(r.v))
  const flush = (run: readonly Row[]): void => {
    const kept = peaks(run)
    if (tail !== undefined && run.at(-1) === tail && kept.at(-1) !== tail) kept.push(tail)
    for (const p of kept) push(p)
  }
  for (let b = 0; b < buckets; b++) {
    const slice = rows.slice(Math.floor(b * size), Math.floor((b + 1) * size))
    if (kind === 'bar') {
      const excepted = slice.filter((r) => finite(r.v) && stands(r))
      let best: Row | undefined
      for (const r of excepted.length > 0 ? excepted : slice)
        if (finite(r.v) && (!best || Math.abs(r.v) > Math.abs(best.v!))) best = r
      push(slice.find((r) => r.n === keep && finite(r.v)) ?? best ?? GAP(slice[0]))
      continue
    }
    let run: Row[] = []
    for (const r of slice) {
      if (finite(r.v)) {
        run.push(r)
        continue
      }
      flush(run)
      run = []
      push(GAP(r))
    }
    flush(run)
  }
  return out
}

export const meanOf = (rows: readonly Row[]): number | undefined => {
  let sum = 0
  let n = 0
  for (const r of rows) {
    if (!finite(r.v)) continue
    sum += r.v
    n++
  }
  return n === 0 ? undefined : sum / n
}

/** The default number format: compact, in the page locale. */
export const compactNumber = (f: Format) => (v: number) =>
  f.number(v, { notation: 'compact', maximumFractionDigits: 1 })

/**
 * A point's x: its `label`, else its day, else its place (`#8`), so a series of bare numbers still
 * reads an x beside its y.
 */
export function pointName(row: Row | undefined, f: Format): string | null {
  if (row === undefined || row.unstamped === true) return null
  if (row.label !== null) return row.label
  if (row.at !== null) return f.date(row.at, 'short', { year: undefined })
  return row.n > 0 ? `#${f.number(row.n)}` : null
}

/** A value as printed: a stacked item says both parts (`5 + 2`). */
const printed = (row: Row & { v: number }, format: (v: number) => string): string =>
  row.parts === undefined ? format(row.v) : `${format(row.parts.base)} + ${format(row.parts.stack)}`

/** `42 · W41` for a named point, `42 · 12 Oct` for a dated one, `42 · #8` for a plain one, an em dash for a gap. */
export function readoutOf(row: Row | undefined, format: (v: number) => string, f: Format): string {
  const value =
    row?.text ??
    (row !== undefined && finite(row.v) ? printed({ ...row, v: row.v }, format) : undefined)
  if (row === undefined || value === undefined) return NON_FINITE
  const name = pointName(row, f)
  return name === null ? value : `${value} · ${name}`
}

/**
 * The polite announcement of a step: `W41: 42` (the name first, as a sentence reads), `#8: 42` for
 * a plain point, `W41: no data` for a gap.
 */
export function announceOf(
  row: Row | undefined,
  format: (v: number) => string,
  f: Format,
  text: SparkText = plainMessages(mark),
): string {
  const name = pointName(row, f)
  const value =
    row?.text ??
    (row === undefined || !finite(row.v)
      ? text('mark.noValue')
      : printed({ ...row, v: row.v }, format))
  return name === null ? value : `${name}: ${value}`
}

/** A point's tooltip: its name over its value, a gap reading as an em dash. */
export function tipOf(
  row: Row | undefined,
  format: (v: number) => string,
  f: Format,
): { title: string | null; value: string } {
  const value =
    row?.text ??
    (row !== undefined && finite(row.v) ? printed({ ...row, v: row.v }, format) : NON_FINITE)
  return { title: pointName(row, f), value }
}

/** The sentence every chart carries: min, max and last. */
export function summaryOf(
  rows: readonly Row[],
  format: (v: number) => string,
  text: SparkText = plainMessages(mark),
): string {
  let lo: number | undefined
  let hi: number | undefined
  let last: number | undefined
  for (const r of rows) {
    if (!finite(r.v)) continue
    if (lo === undefined || r.v < lo) lo = r.v
    if (hi === undefined || r.v > hi) hi = r.v
    last = r.v
  }
  if (lo === undefined || hi === undefined || last === undefined) return text('mark.noData')
  return text('mark.summary', format(lo), format(hi), format(last))
}

export type SparkFrameProps = {
  slot: 'sparkline' | 'mini-bars'
  ariaLabel: string
  /** The sentence behind the name; none for items that carry no numbers to sum up. */
  summary: string | undefined
  height: number | 'fill'
  width: number | undefined
  axisLabels: readonly [string, string, string] | undefined
  rows: readonly Row[]
  readout: (row: Row | undefined) => string
  /** The sentence the live region reads for a step. */
  announce: (row: Row | undefined) => string
  /** The row under a pointer, from its x and the plot element. */
  indexAt: (clientX: number, plot: HTMLElement) => number
  /** The client x of a row on the plot: where its tooltip points. */
  xOf: (index: number, plot: HTMLElement) => number
  /** What the tooltip says of a row. */
  tip: (row: Row | undefined) => { title: string | null; value: string }
  /** `false`: no tooltip. */
  tooltip?: boolean | undefined
  /** The page's shared focus over the rows: it replaces the frame's own active row. */
  focus?: ListFocus<unknown> | undefined
  /** Walks without a label row, the reading handed out (a table cell's figure beside the mark). */
  onRead?: ((reading: string | null) => void) | undefined
  /** `false`: focusable but out of the Tab order (a table's roving stop elsewhere). */
  tabStop?: boolean | undefined
  /**
   * `active` is the row in focus; `span` the first and last rows of a held run (a table row that stands
   * for several days), which has no one focused row of its own and reads by its first.
   */
  children: (active: number | null, span: readonly [number, number] | null) => ReactNode
}

/**
 * The frame. Without `axisLabels` it is an image with a name and no tab stop. With them it is a chart
 * host as the chart kinds are (a `group` described as a chart, one tab stop) that can answer: arrow
 * keys, Home and End (or a pointer) move a readout naming the point into the middle slot of the label
 * row, which at rest holds its own label, and a polite live region reads each step.
 */
export function SparkFrame(props: SparkFrameProps): ReactElement {
  const { slot, ariaLabel, summary, height, width, axisLabels, rows, readout, announce, indexAt } =
    props
  const { focus, onRead, tabStop, xOf, tip } = props
  const [plot, setPlot] = useState<HTMLElement | null>(null)
  const summaryId = useId()
  const chartRole = useText(mark)('mark.chartRole')
  const [own, setOwn] = useState<number | null>(null)
  const last = rows.length - 1
  const shared = useMarkIndex(focus)
  const held = useMarkSpan(focus)
  const heldRows = held?.filter((i) => i <= last)
  const span: readonly [number, number] | null =
    heldRows !== undefined && heldRows.length > 1
      ? [heldRows[0] as number, heldRows.at(-1) as number]
      : null
  const active = focus === undefined ? own : shared !== null && shared <= last ? shared : null
  const interactive =
    (axisLabels !== undefined || focus !== undefined || onRead !== undefined) && rows.length > 0
  // A page's focus or a table cell's own figure already says the reading; anything else tips.
  const tipped = focus === undefined && onRead === undefined && props.tooltip !== false && last >= 0
  const pointed = interactive || tipped
  const current = active ?? last
  const setActive = (next: number | null): void => {
    // Under a shared focus only the pointer arrives here: its keys are the mark target's.
    if (focus !== undefined) return pointMark(focus, next)
    setOwn(next)
  }
  // Read from the rows of this render, so a reading held while the data changes follows it.
  const reading = own === null ? null : readout(rows[own])
  useEffect(() => onRead?.(reading), [onRead, reading])
  const sized = typeof height === 'number' ? { height } : undefined

  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowUp'
        ? current + 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? current - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null
    if (step === null) return
    e.preventDefault()
    e.stopPropagation()
    setActive(Math.min(last, Math.max(0, step)))
  }
  const onPointer = (e: PointerEvent<HTMLElement>): void => {
    // A touch on a mark that cannot answer is a press on what holds it (a card), not a reading.
    if (!interactive && e.pointerType === 'touch') return
    setActive(indexAt(e.clientX, e.currentTarget))
  }

  const a11y = !interactive
    ? ({ role: 'img', tabIndex: -1 } as const)
    : focus !== undefined
      ? { ...markTarget(focus, chartRole), 'data-active-index': active ?? undefined }
      : ({
          role: 'group',
          'aria-roledescription': chartRole,
          'data-chart-role': '',
          tabIndex: tabStop === false ? -1 : 0,
          'data-active-index': active ?? undefined,
          onKeyDown,
          onFocus: () => {
            if (active === null) setActive(last)
          },
          onBlur: () => setActive(null),
        } as const)

  return (
    <div
      data-slot={slot}
      aria-label={ariaLabel}
      aria-describedby={summary === undefined ? undefined : summaryId}
      style={{ ...sized, width }}
      className={cn(
        'relative flex min-w-0 flex-col outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand',
        // A box that clips its overflow (a StatCard's chart) would cut the outer ring: it rings inside.
        "[[data-slot='stat-chart']_&]:-outline-offset-2",
        height === 'fill' && 'h-full',
        width === undefined && 'w-full',
      )}
      {...a11y}
    >
      {summary !== undefined && (
        <span id={summaryId} className="sr-only">
          {summary}
        </span>
      )}
      {/* With a shared focus the page's `focus.live` says each step. */}
      {interactive && focus === undefined && (
        <span data-slot="spark-live" aria-live="polite" className="sr-only">
          {active === null ? '' : announce(rows[active])}
        </span>
      )}
      <div
        ref={setPlot}
        data-slot="spark-plot"
        aria-hidden="true"
        className="relative mx-0.75 min-h-0 flex-1"
        {...(pointed
          ? {
              onPointerMove: onPointer,
              onPointerDown: onPointer,
              ...(focus === undefined && {
                onPointerLeave: (e: PointerEvent<HTMLElement>) => {
                  if (!e.currentTarget.parentElement?.contains(document.activeElement))
                    setActive(null)
                },
              }),
            }
          : {})}
      >
        {props.children(active, span)}
      </div>
      {tipped && plot !== null && active !== null && rows[active] !== undefined && (
        <SparkTip plot={plot} index={active} xOf={xOf} {...tip(rows[active])} />
      )}
      {axisLabels === undefined ? null : (
        <div
          data-slot="spark-labels"
          aria-hidden="true"
          className={cn(
            '@container relative grid h-4 shrink-0 grid-cols-[1fr_2fr_1fr] items-end text-xs leading-4 text-muted-foreground tabular-nums',
            // A stat's chart box rings inside: the labels keep clear of the ring's two pixels.
            "[[data-slot='stat-chart']_&]:px-1 [[data-slot='stat-chart']_&]:pb-0.5 [[data-slot='stat-chart']_&]:leading-3.5",
          )}
        >
          <span className={cn('col-start-1 row-start-1 truncate', active !== null && SIDE_YIELDS)}>
            {axisLabels[0]}
          </span>
          {/* The readout's box is half the row at every moment, so nothing beside it moves. In a row too
              narrow for that half, a reading is drawn over the whole line and the end labels hide in place. */}
          <span
            data-slot="chart-readout"
            className={cn(
              'col-start-2 row-start-1 h-full min-w-0 text-center',
              active !== null && 'text-foreground',
            )}
          >
            <span
              className={cn(
                'block truncate px-1',
                active !== null && '@max-[18rem]:absolute @max-[18rem]:inset-x-0',
              )}
            >
              {active === null ? axisLabels[1] : readout(rows[active])}
            </span>
          </span>
          <span
            className={cn(
              'col-start-3 row-start-1 truncate justify-self-end',
              active !== null && SIDE_YIELDS,
            )}
          >
            {axisLabels[2]}
          </span>
        </div>
      )}
    </div>
  )
}

/** `format` defaulted to the compact page-locale number, plus the formatter for dated readouts. */
export function useSparkFormat(format: ((v: number) => string) | undefined): {
  f: Format
  fmt: (v: number) => string
} {
  const f = useFormat()
  return { f, fmt: format ?? compactNumber(f) }
}
