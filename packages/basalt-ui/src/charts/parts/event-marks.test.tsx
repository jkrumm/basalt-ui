import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ChartEvent } from '../contract'
import { useEventMarks } from './event-marks'

afterEach(cleanup)

const events: ChartEvent[] = [
  { at: -5, label: 'before', count: 1 },
  { at: 105, label: 'after', count: 1 },
]
const frame = { x: 0, y: 30, width: 100 }

describe('useEventMarks', () => {
  test('an event off the axis takes no mark and no room', () => {
    const { result } = renderHook(() => useEventMarks(events))
    act(() => result.current.onFrame(frame, (x) => Number(x) / 100))
    expect(result.current.room).toBe(false)
  })

  test('an event on the axis keeps room for its mark', () => {
    const { result } = renderHook(() => useEventMarks(events))
    act(() => result.current.onFrame(frame, (x) => (Number(x) + 10) / 100))
    expect(result.current.room).toBe(true)
  })

  test('a plot with no height to spare keeps every event a rule', () => {
    const { result } = renderHook(() => useEventMarks(events, true))
    act(() => result.current.onFrame(frame, () => 0.5))
    expect([result.current.room, ...events.map(result.current.marked)]).toEqual([
      false,
      false,
      false,
    ])
  })
})
