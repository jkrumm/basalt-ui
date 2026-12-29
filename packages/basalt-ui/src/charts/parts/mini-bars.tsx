/**
 * `MiniBars` of `basalt-ui/charts`: the small mark of `core/spark`, and with `x` the same strip on
 * a time axis, under a chart's own hours and sharing its cursor.
 */
import { useState } from 'react'
import type { ReactElement } from 'react'
import { MiniBarsView } from '../../core/spark/mini-bars'
import type { MiniBarPoint, MiniBarsProps, MiniBarsTimeProps } from '../contract'
import { TimeRule, useTimeCursor } from './time-rule'

/** A bar leaves this share of its slot free on each side, as a chart's bar does. */
const AIR = 0.1

const atOf = (point: MiniBarPoint | undefined): number | undefined => {
  if (typeof point !== 'object' || point === null || point.at === undefined) return undefined
  return Number(point.at)
}

/**
 * A row of small marks, one per item, with the state of each: `bars` from a zero baseline, `ticks`, one per
 * item, whose height ranks its state (a fleet by state) or `capsules` whose height is the value (each run's duration; an
 * item with a tone and no value is a dot). A counted zero is a 2 px baseline mark in a firmer ink, so it
 * never reads as a dropped run (a gap, `null`, draws nothing). A `tone` on a point is closed to the tone set: `neutral`
 * and the `common` one (default `good`) are drawn quiet, every other tone at full strength, so the
 * exception stands out of the texture. Untoned bars are dim ink with the `highlight` item (default
 * the last) lit; the lit bar is drawn in the foreground ink, and a host may set `--basalt-spark-now` to recolor it. No
 * `color`. A point's `stack` puts a second series on its `value` (`bars` only): the value in firm
 * ink from the baseline, the stack faint on it, both in the readout ("5 + 2") and neither lit at
 * rest; name the two in `sentence`. `max` sets the top of the scale, so the strips of a list compare.
 * `sentence` says what the strip shows and is its name; the marks are hidden from it.
 * Past 120 `bars` each bar stands for a run of items (the `highlight` one first, then an exception
 * one), so a count belongs in the sentence; `ticks` and `capsules` draw every item. A tick tells its
 * state by height as well as hue: `neutral` is the shortest, the common tone next, `bad` the full strip.
 * A `bad` capsule is broken near its top, a head over a gap, since its height is its value.
 * With `axisLabels` the arrow keys and a pointer walk the items into the middle label; with a
 * `focus` (`useChartFocus` over the same items) they walk the page's one focus, and the page reads
 * `focus.readout`. A `StatCard` or a `StatCell` chart slot draws it as it is.
 * With `x` each bar stands at its point's `at` on a time axis, `x.step` wide: give it the chart's
 * `y.gutter`, `y.gutterEnd` and `cursor`, and rows of strips stand on the chart's hours with its
 * line running through them.
 *
 * @useWhen a card, a table row or a strip shows a state or a count per item: runs, hosts, days; rows of counts under a chart's hours
 * @neverWhen the items need axes, a legend or more than two series (use a bar chart), or one share of a limit (use Meter)
 * @instead Sparkline, Bars
 *
 * @example
 * <MiniBars points={perDay} height={72} axisLabels={['Mon', 'Today', 'Sun']} sentence="Shipped 41 this week, most on Friday" />
 * <MiniBars
 *   points={week.map((d) => ({ value: d.planned, stack: d.upkeep, label: d.day }))}
 *   max={busiestDay}
 *   height={20}
 *   width={48}
 *   sentence="12 shipped in 7 days: 9 planned, 3 upkeep"
 * />
 * <MiniBars
 *   points={hours.map((h) => ({ value: h.shipped, at: h.from }))}
 *   x={{ domain: [from, now], step: 3_600_000 }}
 *   y={{ gutter: 120, gutterEnd: 80 }}
 *   cursor="clock"
 *   max={busiestHour}
 *   height={32}
 *   sentence="Argo, shipped by hour"
 * />
 * <MiniBars
 *   form="capsules"
 *   points={runs.map((r) => ({ value: r.seconds, tone: r.tone, label: r.at, text: r.outcome }))}
 *   height={24}
 *   sentence="Last 20 runs: 18 succeeded, 2 failed"
 * />
 */
export function MiniBars(props: MiniBarsProps & MiniBarsTimeProps): ReactElement {
  const { x, y, cursor, ...strip } = props
  if (x === undefined) return <MiniBarsView {...strip} />
  return <TimeBars strip={strip} x={x} y={y} cursor={cursor} />
}

function TimeBars(props: {
  strip: MiniBarsProps
  x: NonNullable<MiniBarsTimeProps['x']>
  y: MiniBarsTimeProps['y']
  cursor: string | undefined
}): ReactElement {
  const { x, y, cursor } = props
  const { width: boxWidth, ...strip } = props.strip
  const [from, to] = [x.domain[0].getTime(), x.domain[1].getTime()]
  const span = to - from
  const left = y?.gutter ?? 0
  const right = y?.gutterEnd ?? 0
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const share = useTimeCursor(box, {
    group: cursor,
    span: { from, to, step: x.step, date: true },
    plot: (width) => ({ left, width: width - left - right }),
  })
  const place = (index: number): { left: number; width: number } | null => {
    const at = atOf(strip.points[index])
    if (at === undefined || !(span > 0) || at < from || at >= to) return null
    const slot = Math.min(x.step, to - at)
    return {
      left: ((at - from + slot * AIR) / span) * 100,
      width: ((slot * (1 - 2 * AIR)) / span) * 100,
    }
  }
  return (
    <div
      ref={setBox}
      data-slot="time-bars"
      style={{
        position: 'relative',
        paddingLeft: left,
        paddingRight: right,
        width: boxWidth,
        ...(strip.height === 'fill' && { height: '100%' }),
      }}
    >
      <MiniBarsView {...strip} place={place} />
      {share !== null && (
        <TimeRule left={`calc(${left}px + (100% - ${left + right}px) * ${share})`} />
      )}
    </div>
  )
}
