import type { ReactElement } from 'react'
import { cn } from '../cn'
import { enterOf } from '../enter'
import { markItem } from '../mark-focus'
import { MARK_COMMON, MARK_FULL, isQuietTone, markFill } from '../mark-tone'
import type { Tone } from '../ports'
import type { MiniBarsProps } from '../mark-types'
import { barGeometry, capValues } from './compile-spark'
import {
  BAR_CAP,
  OFF_SCALE_CARET,
  SparkFrame,
  announceOf,
  pool,
  readoutOf,
  summaryOf,
  toRows,
  useSparkFormat,
} from './sparkline-shared'
import type { Row } from './sparkline-shared'
import { useMessages } from '../../core/messages/use-messages'
import { mark } from '../../core/messages/mark'

type Form = NonNullable<MiniBarsProps['form']>

/** The row of items per form: how wide an item's slot is and how the slots sit in the box. */
const STRIP: Readonly<Record<Form, string>> = {
  bars: 'justify-center',
  ticks: 'h-full max-h-4 justify-start',
  capsules: 'justify-start',
}
/** The gap a form asks for at normal density, as a step of the spacing unit (`--basalt-space`). */
const GAP_STEP: Readonly<Record<Form, number>> = { bars: 0.75, ticks: 0.5, capsules: 0.75 }
const SLOT: Readonly<Record<Form, string>> = {
  bars: 'max-w-6',
  ticks: 'max-w-1',
  capsules: 'max-w-2.5',
}

/**
 * The gap between items: the form's gap, shrunk so `n` one-pixel items always fit the strip. Every
 * item is at least a pixel, so the gaps may take the rest of the width and no more.
 */
function gapOf(form: Form, n: number): string {
  return `max(0px, min(calc(var(--basalt-space) * ${GAP_STEP[form]}), calc((100% - ${n}px) / ${Math.max(n - 1, 1)})))`
}

/**
 * A tick's height by state, percent of the strip, so the state is told by shape as well as hue: the
 * quiet `neutral` is shortest, the `common` tone next, the exceptions taller, `bad` the full strip.
 */
const TICK_HEIGHT: Readonly<Record<Tone, number>> = {
  neutral: 40,
  good: 80,
  accent: 80,
  info: 80,
  warn: 80,
  bad: 100,
}
/** The common tone's tick, whichever tone the page names common. */
const TICK_COMMON = 60

/** The tallest capsule is the box; a run too short to draw keeps a round one this tall. */
const CAPSULE_FLOOR = 'min-h-2'

/**
 * A row of small marks, one per item, with the state of each: `bars` from a zero baseline, `ticks`, one per
 * item, whose height ranks its state (a fleet by state) or `capsules` whose height is the value (each run's duration; an
 * item with a tone and no value is a dot). A counted zero is a 2 px baseline mark in a firmer ink, so it
 * never reads as a dropped run (a gap, `null`, draws nothing). A `tone` on a point is closed to the tone set: `neutral`
 * and the `common` one (default `good`) are drawn quiet, every other tone at full strength, so the
 * exception stands out of the texture. Untoned bars are dim ink with the `highlight` item (default
 * the last) lit; the lit bar is drawn in the foreground ink, and a host may set `--basalt-spark-now` to recolor it. No
 * `color`. `sentence` says what the strip shows and is its name; the marks are hidden from it.
 * Past 120 `bars` each bar stands for a run of items (the `highlight` one first, then an exception
 * one), so a count belongs in the sentence; `ticks` and `capsules` draw every item. A tick tells its
 * state by height as well as hue: `neutral` is the shortest, the common tone next, `bad` the full strip.
 * With `axisLabels` the arrow keys and a pointer walk the items into the middle label; with a
 * `focus` (`useChartFocus` over the same items) they walk the page's one focus, and the page reads
 * `focus.readout`. A `StatCard` or a `StatCell` chart slot draws it as it is.
 *
 * @useWhen a card, a table row or a strip shows a state or a count per item: runs, hosts, days
 * @neverWhen the items need axes, a legend or several series (use a bar chart), or one share of a limit (use Meter)
 * @instead Sparkline, Bars
 *
 * @example
 * <MiniBars points={perDay} height={72} axisLabels={['Mon', 'Today', 'Sun']} sentence="Shipped 41 this week, most on Friday" />
 * <MiniBars
 *   form="capsules"
 *   points={runs.map((r) => ({ value: r.seconds, tone: r.tone, label: r.at, text: r.outcome }))}
 *   height={24}
 *   sentence="Last 20 runs: 18 succeeded, 2 failed"
 * />
 */
export function MiniBars(props: MiniBarsProps): ReactElement {
  return <MiniBarsView {...props} />
}

/** `MiniBars` with the reading handed out, for a table cell that writes it beside the strip. */
export function MiniBarsView(
  props: MiniBarsProps & {
    onRead?: ((reading: string | null) => void) | undefined
    tabStop?: boolean | undefined
  },
): ReactElement {
  const t = useMessages(mark)
  const { points, height, width, axisLabels, format, cap, focus, form = 'bars' } = props
  const common = props.common ?? MARK_COMMON
  const { f, fmt } = useSparkFormat(format)
  const all = toRows(points)
  // A numeric highlight indexes the points as given, so it names an item by its 1-based `n`.
  const picked = typeof props.highlight === 'number' ? props.highlight + 1 : undefined
  // Only bars pool: a tick or a capsule is an item. A shared focus indexes the points as given.
  const rows =
    form === 'bars' && focus === undefined
      ? pool(
          all,
          BAR_CAP,
          'bar',
          (r) => r.tone !== undefined && !isQuietTone(r.tone, common),
          picked,
        )
      : all
  const toned = form !== 'bars' || rows.some((r) => r.tone !== undefined)
  const highlight = props.highlight ?? (toned ? -1 : 'last')
  const lit = highlight === 'last' ? rows.length - 1 : rows.findIndex((r) => r.n === highlight + 1)
  const { values, over } = capValues(
    rows.map((r) => r.v),
    cap,
  )
  const capped = new Set(over)
  // Percent space: only the vertical part is read, the flex row places the items across.
  const rects = barGeometry({ values, width: 100, height: 100, gap: 0 })
  const peak = values.reduce<number>((m, v) => (v === null ? m : Math.max(m, Math.abs(v))), 0)

  return (
    <SparkFrame
      slot="mini-bars"
      ariaLabel={props.sentence}
      summary={props.summary ?? (form === 'ticks' ? undefined : summaryOf(all, fmt, t))}
      height={height}
      width={width}
      axisLabels={axisLabels}
      rows={rows}
      focus={focus}
      onRead={props.onRead}
      tabStop={props.tabStop}
      readout={(row) => readoutOf(stated(row, form), fmt, f)}
      announce={(row) => announceOf(stated(row, form), fmt, f, t)}
      indexAt={(clientX, plot) => {
        let best = rows.length - 1
        let distance = Number.POSITIVE_INFINITY
        for (const el of plot.querySelectorAll<HTMLElement>('[data-index]')) {
          const box = el.getBoundingClientRect()
          const d = Math.abs(box.left + box.width / 2 - clientX)
          if (d < distance) {
            distance = d
            best = Number(el.getAttribute('data-index'))
          }
        }
        return best
      }}
    >
      {(active) => {
        const on = active ?? lit
        // A toned strip keeps each item's paint, so a walk dims the others instead.
        const dimsOthers = toned && focus === undefined && active !== null
        return (
          <div
            data-form={form}
            className={cn(
              'absolute inset-x-0 bottom-0 flex items-stretch',
              STRIP[form],
              // A capped bar keeps the room its off-scale caret takes over it.
              form !== 'ticks' && (capped.size === 0 ? 'top-0' : 'top-1.5'),
            )}
            style={{ columnGap: gapOf(form, rows.length) }}
          >
            {rows.map((row, i) => {
              const point = props.points[row.n - 1]
              const arrival = enterOf(
                point === undefined ? undefined : props.enterDelay?.(point, row.n - 1),
              )
              return (
                <span
                  // Rows are positional and never reorder.
                  // oxlint-disable-next-line react/no-array-index-key
                  key={i}
                  data-index={i}
                  {...markItem(focus, i)}
                  className={cn(
                    'relative h-full min-w-0 flex-1',
                    SLOT[form],
                    dimsOthers && i !== active && 'opacity-40',
                    arrival?.className,
                  )}
                  style={arrival?.style}
                >
                  <Mark
                    form={form}
                    row={row}
                    rect={rects[i] ?? null}
                    share={peak === 0 || values[i] === null ? null : Math.abs(values[i]!) / peak}
                    toned={toned}
                    common={common}
                    on={i === on}
                  />
                  {capped.has(i) && rects[i] !== null && rects[i] !== undefined && (
                    <span
                      data-slot="spark-caret"
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-full text-[6px] leading-none text-muted-foreground"
                      style={{ top: form === 'bars' ? `${rects[i]!.y}%` : 0 }}
                    >
                      {OFF_SCALE_CARET}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        )
      }}
    </SparkFrame>
  )
}

/**
 * A tick or a capsule with a tone and no value is a state, not a gap: it reads as its `text`, else
 * a skipped capsule as "skipped" and a tick as its tone.
 */
function stated(row: Row | undefined, form: Form): Row | undefined {
  if (
    row?.tone === undefined ||
    form === 'bars' ||
    row.text !== undefined ||
    Number.isFinite(row.v)
  )
    return row
  return { ...row, text: form === 'capsules' ? 'skipped' : row.tone }
}

/** One item's mark: its shape by form, its paint by tone and whether it is the lit or walked one. */
function Mark(props: {
  form: Form
  row: Row
  rect: { y: number; height: number } | null
  /** The value against the strip's peak, `null` for an item without one. */
  share: number | null
  toned: boolean
  common: Tone
  on: boolean
}): ReactElement | null {
  const { form, row, rect, share, toned, common, on } = props
  const tone: Tone = row.tone ?? 'neutral'
  const paint = toned ? (on ? MARK_FULL[tone] : markFill(tone, common)) : undefined
  const shared = {
    'data-slot': 'spark-bar',
    'data-tone': row.tone,
    'data-lit': on ? '' : undefined,
  }
  if (form === 'ticks') {
    const pct = tone === common ? TICK_COMMON : TICK_HEIGHT[tone]
    return (
      <span
        {...shared}
        className={cn('absolute inset-x-0 bottom-0 rounded-full', paint)}
        style={{ height: `${pct}%` }}
      />
    )
  }
  if (form === 'capsules') {
    if (row.v === null) {
      // A skipped item is a dot; an item with neither a value nor a tone is a gap.
      return row.tone === undefined ? null : (
        <span
          {...shared}
          data-skipped=""
          className={cn(
            'absolute bottom-0 left-1/2 size-1.5 max-w-full -translate-x-1/2 rounded-full',
            paint,
          )}
        />
      )
    }
    return (
      <span
        {...shared}
        className={cn('absolute inset-x-0 bottom-0 rounded-full', CAPSULE_FLOOR, paint)}
        style={{ height: `${(share ?? 0) * 100}%` }}
      />
    )
  }
  if (rect === null) return null
  // A counted zero is a 2 px mark on the zero line in a firmer ink, so it reads as a count, not a gap.
  const zero = rect.height === 0
  return (
    <span
      {...shared}
      className={cn(
        'absolute inset-x-0',
        // The data end is rounded: the top of a bar above zero, the bottom of one below.
        zero ? 'h-0.5 rounded-full' : (row.v ?? 0) < 0 ? 'rounded-b-[3px]' : 'rounded-t-[3px]',
        paint ??
          (on
            ? ''
            : zero
              ? 'bg-foreground/60 dark:bg-foreground/64'
              : 'bg-foreground/34 dark:bg-foreground/38'),
      )}
      style={{
        // A zero's tick ends on the zero line and never starts above the strip's top edge.
        top: zero ? `max(0px, calc(${rect.y}% - 2px))` : `${rect.y}%`,
        height: zero ? undefined : `${rect.height}%`,
        ...(on && !toned ? { background: 'var(--basalt-spark-now, var(--color-foreground))' } : {}),
      }}
    />
  )
}
