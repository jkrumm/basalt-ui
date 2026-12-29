import { describe, expect, test } from 'bun:test'
import { ruleShare } from '../parts/time-rule'
import { countOf, joinEvents, markGroups, pressOf, toneOfEvents } from './event-marks'
import type { ChartEvent } from '../contract'

const place = (e: ChartEvent): number | null => (typeof e.at === 'number' ? e.at : null)
const event = (at: number | string, more: Partial<ChartEvent> = {}): ChartEvent => ({
  at,
  label: `e${at}`,
  ...more,
})

describe('event marks', () => {
  test('events nearer than 20 px to the first of a group join it', () => {
    const groups = joinEvents([event(40), event(0), event(19), event(21), event('off')], place)
    expect(groups.map((g) => g.events.map((e) => e.at))).toEqual([
      [0, 19],
      [21, 40],
    ])
  })

  test('a lone plain event stays a rule', () => {
    const groups = joinEvents(
      [event(0), event(100, { count: 1 }), event(200, { tone: 'bad' })],
      place,
    )
    expect(markGroups(groups).map((g) => g.x)).toEqual([100, 200])
  })

  test('a joined mark adds its counts, takes the loudest tone and hands every event to a press', () => {
    const heard: unknown[] = []
    const held = [
      event(0, { count: 3, tone: 'good' }),
      event(1, { tone: 'warn', onPress: (all) => heard.push(all) }),
    ]
    expect(countOf(held)).toBe(4)
    expect(toneOfEvents(held)).toBe('warn')
    pressOf(held)?.()
    expect(heard).toEqual([held])
    expect(pressOf([event(0)])).toBeUndefined()
  })
})

describe('the line on a time axis', () => {
  const span = { from: 0, to: 100, date: false }

  test('without a step it stands at the x itself, off the axis it is gone', () => {
    expect(ruleShare(25, span)).toBe(0.25)
    expect(ruleShare(101, span)).toBeNull()
    expect(ruleShare(new Date(25), span)).toBeNull()
  })

  test('with a step it stands in the middle of the slot, the last one as wide as it is', () => {
    expect(ruleShare(31, { ...span, step: 30 })).toBe(0.45)
    expect(ruleShare(100, { ...span, step: 30 })).toBe(0.95)
  })
})
