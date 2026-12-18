/**
 * The data of the small marks (`Sparkline`, `MiniBars`). Types only, no value symbols. They live in
 * `core` because a table cell takes them too (`c.spark`), and `./table` must not name the chart
 * engine's types. `basalt-ui/charts` re-exports them through its contract.
 */
import type { ListFocus, Tone } from './ports'

export type SparkPoint =
  | number
  | null
  | { value: number | null; at?: Date | number | undefined; label?: string | undefined }

/**
 * One item of `MiniBars`: a bare value, a gap (`null`) or an object with its tone. A `capsules` item
 * with a tone and no value is a skipped one, drawn as a dot; a `ticks` item needs no value.
 */
export type MiniBarPoint =
  | number
  | null
  | {
      value?: number | null | undefined
      /** The item's state, closed to the tone set; the common one is drawn quiet. */
      tone?: Tone | undefined
      at?: Date | number | undefined
      label?: string | undefined
      /** What the readout says in place of the value ("Failed", "Skipped"). */
      text?: string | undefined
      /**
       * A second series stacked on `value`, in `bars` only: `value` is the bar from the baseline in
       * firm ink, this one the faint part on it. Pass it on every point (`0` for none). Counts only:
       * a negative `value` takes no stack.
       */
      stack?: number | null | undefined
    }
// A point's readout is its value, then its stamp: its `label`, else its day, else its place (`#8`).
// `label: ''` adds none, for a `text` that carries its own.

/**
 * A line the series must stay on one side of: dashed, named on the plot. A run of samples past it is
 * that stretch of the line in the rule's tone, a lone breach a dot, and the summary says how long the
 * series was past it.
 */
export type SparkThreshold = {
  value: number
  /** The rule's name beside it ("SLO 99.5%"), drawn where the plot is 40 px or taller. */
  label: string
  /** The side of `value` that breaks the rule. */
  breach: 'above' | 'below'
  /** The tone of a breach, stretch or dot, default `warn`. */
  tone?: Tone | undefined
}

/** The one sentence a small mark says what it shows with: its accessible name, required. */
export type MarkName = {
  /** What the mark shows, in one sentence ("ROAS 4.3x against a 2.5x target"). */
  sentence: string
}

export type SparklineBase = {
  points: readonly SparkPoint[]
  height: number | 'fill'
  width?: number
  form?: 'line' | 'area'
  /** The line, its area and the now dot in a status tone; `neutral` (default) is the muted ink. */
  tone?: Tone | undefined
  /** A value, the `'mean'`, or a target range: two dashed lines with a faint band between. */
  reference?: number | 'mean' | { min: number; max: number }
  /** A second series in muted ink on the same scale, point for point (the period before). */
  compare?: readonly SparkPoint[] | undefined
  threshold?: SparkThreshold | undefined
  /**
   * The one focus seam (`useChartFocus`) over the points: arrow keys and a pointer walk them and the
   * page reads `focus.readout`. The page renders `focus.live` once. A series past the pooling cap is
   * not pooled with a `focus`, so index and point match.
   */
  focus?: ListFocus<unknown> | undefined
  /**
   * The highest value the plot scales to: a point above it is drawn on the top edge with the
   * off-scale caret, so one outlier does not flatten the rest. The readout, the announcement and the
   * summary keep the true value.
   */
  cap?: number | undefined
  /**
   * The label row (start, middle, end). With it the sparkline answers: arrow keys, Home, End or a
   * pointer step a readout naming the point into the middle slot, announce it politely, and dim the
   * line round the point.
   */
  axisLabels?: readonly [string, string, string]
  /**
   * `false` leaves out the tooltip a hover or a key step shows: the point's name over its value, as
   * the chart kinds' tooltip does. A mark with a `focus` or read by a table cell has none.
   */
  tooltip?: false | undefined
  format?: (v: number) => string
  summary?: string
}

export type SparklineProps = SparklineBase & MarkName

export type MiniBarsProps = Omit<
  SparklineBase,
  'points' | 'form' | 'reference' | 'compare' | 'threshold' | 'tone'
> &
  MarkName & {
    points: readonly MiniBarPoint[]
    /**
     * `bars` (default) from a zero baseline; `ticks`, one per item, whose height ranks its state (a fleet by state);
     * `capsules` whose height is the value (each run's duration), an item without one a dot.
     */
    form?: 'bars' | 'ticks' | 'capsules'
    /** The tone drawn quiet, with `neutral`; every other tone is full. Default `good`. */
    common?: Tone
    /**
     * The value at the top of the strip, in `bars` and `capsules`: several strips given one `max`
     * share a scale. An item past it (its stack included) is held there under the off-scale caret.
     * Default the strip's own peak.
     */
    max?: number | undefined
    /** The lit item, at full strength. Default `'last'` for untoned bars, none otherwise. */
    highlight?: number | 'last'
    /**
     * When each item arrives, in ms after the strip mounts: an item fades in and rises 4 px at the
     * delay you return for its point and its place in `points` (a bar that stands for a run of
     * pooled items takes the delay of the item it shows). `undefined` leaves the item there at
     * once. Reduced motion shows every item at once.
     *
     * @example
     * <MiniBars points={perDay} sentence="Shipped 41 this week" height={72} enterDelay={(_, i) => 40 * i} />
     */
    enterDelay?: ((point: MiniBarPoint, index: number) => number | undefined) | undefined
  }
