/**
 * Dated events as marks: which events join (nearer than 20 px), and what a joined mark says. Pure.
 */
import type { Tone } from '../../core/ports'
import type { ChartEvent } from '../contract'

/** Events closer than this on the axis are one mark, px. */
export const EVENT_JOIN_PX = 20

/** One mark's events and where the first of them stands, px from the plot's left. */
export type EventGroup = { x: number; events: readonly ChartEvent[] }

/** An event that asks for a mark of its own, however far the others are. */
export const asksForMark = (e: ChartEvent): boolean =>
  e.tone !== undefined || e.count !== undefined || e.onPress !== undefined

/**
 * The events by their place, each one nearer than {@link EVENT_JOIN_PX} to the first of a group
 * joining it. An event with no place (off the axis) is in none.
 */
export function joinEvents(
  events: readonly ChartEvent[],
  place: (e: ChartEvent) => number | null,
): EventGroup[] {
  const placed = events
    .flatMap((event) => {
      const x = place(event)
      return x === null ? [] : [{ x, event }]
    })
    .toSorted((a, b) => a.x - b.x)
  const groups: { x: number; events: ChartEvent[] }[] = []
  for (const { x, event } of placed) {
    const last = groups.at(-1)
    if (last !== undefined && x - last.x < EVENT_JOIN_PX) last.events.push(event)
    else groups.push({ x, events: [event] })
  }
  return groups
}

/** The groups drawn as marks: a joined one, or one event that asks for a mark. */
export const markGroups = (groups: readonly EventGroup[]): EventGroup[] =>
  groups.filter((g) => g.events.length > 1 || g.events.some(asksForMark))

/** The number a mark writes: each event counts as its `count`, else one. */
export const countOf = (events: readonly ChartEvent[]): number =>
  events.reduce((sum, e) => sum + (e.count ?? 1), 0)

/** The loudest first: a joined mark takes the first of its events' tones. */
const TONES: readonly Tone[] = ['bad', 'warn', 'accent', 'info', 'good', 'neutral']

export const toneOfEvents = (events: readonly ChartEvent[]): Tone | undefined =>
  TONES.find((tone) => events.some((e) => e.tone === tone))

/** The press of a mark: the first handler its events name, given all of them. */
export const pressOf = (events: readonly ChartEvent[]): (() => void) | undefined => {
  const press = events.find((e) => e.onPress !== undefined)?.onPress
  return press === undefined ? undefined : () => press(events)
}
