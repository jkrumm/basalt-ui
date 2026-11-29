import { describe, expect, test } from 'bun:test'
import { firstMinute } from './schedule-model'

const span = (from: number, to: number, before = false) => ({
  from: from * 60,
  to: to * 60,
  continues: { before },
})
const day: readonly [number, number] = [0, 24 * 60]
const top = (
  spans: ReturnType<typeof span>[],
  hours: number,
  now: number | null = null,
  window = day,
): number | null => {
  const minute = firstMinute({
    spans,
    viewport: hours * 60,
    window,
    now: now === null ? null : now * 60,
  })
  return minute === null ? null : minute / 60
}

describe('firstMinute', () => {
  test('the earliest event sits one hour below the top', () => {
    expect(top([span(13, 14), span(15, 18)], 8)).toBe(12)
  })

  test('the air shrinks until every event that can fit is shown', () => {
    expect(top([span(13, 18)], 5.5)).toBe(12.5)
    expect(top([span(13, 18)], 5)).toBe(13)
  })

  test('events taller than the viewport open on the first one', () => {
    expect(top([span(7, 8), span(19, 20)], 6)).toBe(6)
  })

  test('a now inside the span and below the fold comes into view', () => {
    expect(top([span(7, 8), span(19, 20)], 6, 15)).toBe(10)
    expect(top([span(7, 8), span(19, 20)], 6, 9)).toBe(6)
    expect(top([span(7, 8), span(19, 20)], 6, 22)).toBe(6)
  })

  test('an event from an earlier day counts only when nothing starts here', () => {
    expect(top([span(0, 2, true), span(13, 14)], 8)).toBe(12)
    expect(top([span(0, 2, true)], 8)).toBe(0)
  })

  test('the scroll stays inside the window; no event in it is null', () => {
    expect(top([span(22, 23)], 8)).toBe(16)
    expect(top([span(9, 10)], 8, null, [8 * 60, 18 * 60])).toBe(8)
    expect(top([span(6, 7)], 8, null, [8 * 60, 18 * 60])).toBeNull()
    expect(top([], 8)).toBeNull()
  })
})
