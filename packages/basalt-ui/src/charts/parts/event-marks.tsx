/**
 * The marks of dated events over a plot (`ChartEvent` with a tone, a count or a press, and events
 * nearer than 20 px): HTML over the engine's picture, so a press is a button the keyboard reaches.
 */
import { useCallback, useMemo, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import type { ChartEvent } from '../contract'
import { EVENT_ROOM_PX } from '../core/compile'
import {
  asksForMark,
  countOf,
  joinEvents,
  markGroups,
  pressOf,
  toneOfEvents,
} from '../core/event-marks'
import { CV } from '../core/theme'
import type { ChartX } from '../types'
import { toneInk } from './cartesian-adapt'

/** A mark as last laid out: its place in the chart box, and which events (by index) it holds. */
type Placed = { left: number; top: number; at: readonly number[] }

type Frame = { x: number; y: number; width: number }

const NONE: readonly Placed[] = []

export type EventMarks = {
  /** Whether an event is drawn as a mark, so it draws no rule and no dot. */
  marked: (e: ChartEvent) => boolean
  /** Whether the plot keeps room over it for marks. */
  room: boolean
  /** The host's plot frame and the x axis as drawn: places the marks. */
  onFrame: (frame: Frame, fraction: (x: ChartX) => number | null) => void
  layer: ReactNode
}

/** `rules`: the plot has no height to spare, so every event stays a rule. */
export function useEventMarks(
  events: readonly ChartEvent[] | undefined,
  rules = false,
): EventMarks {
  const [placed, setPlaced] = useState(NONE)
  const onFrame = useCallback<EventMarks['onFrame']>(
    (frame, fraction) => {
      const list = rules ? [] : (events ?? [])
      const groups = markGroups(
        joinEvents(list, (e) => {
          const share = fraction(e.at)
          // Off the axis an event has no mark, as a clipped rule had no line.
          return share === null || share < 0 || share > 1 ? null : share * frame.width
        }),
      )
      const next = groups.map((g) => ({
        left: frame.x + g.x,
        top: frame.y - EVENT_ROOM_PX / 2,
        at: g.events.map((e) => list.indexOf(e)),
      }))
      // Every layout reports: only a moved or regrouped mark renders again.
      setPlaced((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next))
    },
    [events, rules],
  )
  // Indices, not objects: a page that writes its events inline keeps its marks across renders.
  const joined = placed.flatMap((p) => p.at).join(',')
  const marked = useMemo(() => {
    const held = new Set(joined === '' ? [] : joined.split(',').map(Number))
    return (e: ChartEvent): boolean =>
      !rules && (asksForMark(e) || held.has(events?.indexOf(e) ?? -1))
  }, [joined, events, rules])
  const layer = placed.map((p) => {
    const held = p.at.flatMap((i) => events?.[i] ?? [])
    return held.length === 0 ? null : (
      <EventMark key={p.at.join(',')} events={held} left={p.left} top={p.top} />
    )
  })
  // Room only for marks that stand on the axis, so it is known after the first layout.
  return { marked, room: placed.length > 0, onFrame, layer }
}

/** Under the 20 px the marks stand apart at least, so two never cover each other. */
const MARK_PX = 18

const MARK_STYLE: CSSProperties = {
  position: 'absolute',
  translate: '-50% -50%',
  display: 'grid',
  placeItems: 'center',
  minWidth: MARK_PX,
  height: MARK_PX,
  padding: '0 4px',
  borderRadius: MARK_PX,
  border: '1px solid',
  background: CV.surface,
  fontSize: 11,
  lineHeight: 1,
  fontVariantNumeric: 'tabular-nums',
}

function EventMark(props: {
  events: readonly ChartEvent[]
  left: number
  top: number
}): ReactElement {
  const { events, left, top } = props
  const tone = toneOfEvents(events)
  const count = countOf(events)
  const names = events.map((e) => (e.note === undefined ? e.label : `${e.label}: ${e.note}`))
  const name = `${count}, ${names.join(', ')}`
  const style: CSSProperties = {
    ...MARK_STYLE,
    left,
    top,
    color: tone === undefined ? CV.inkMuted : toneInk(tone),
  }
  const press = pressOf(events)
  if (press === undefined)
    return (
      <span data-slot="event-mark" data-tone={tone} style={style}>
        <span aria-hidden="true">{count}</span>
        <span className="sr-only">{name}</span>
      </span>
    )
  return (
    <button
      type="button"
      data-slot="event-mark"
      data-tone={tone}
      aria-label={name}
      onClick={press}
      className="focus-ring cursor-pointer"
      style={style}
    >
      {count}
    </button>
  )
}
