import { describe, expect, test } from 'bun:test'
import { layoutDrift, opensUpward } from './steady'
import type { Box, Reading } from './steady'

const box: Box = { top: 10, left: 20, width: 100, height: 30 }
const reading = (top: number): Reading => [
  { name: 'div[card]', box },
  { name: 'div[row]', box: { ...box, top } },
]

describe('layoutDrift', () => {
  test('equal readings are still', () => {
    expect(layoutDrift(reading(50), reading(50))).toBeNull()
  })

  test('0.4 px is noise, 0.6 px is a move', () => {
    expect(layoutDrift(reading(50), reading(50.4))).toBeNull()
    expect(layoutDrift(reading(50), reading(50.6))).toBe(
      'div[row] 20,50 100x30 became 20,50.6 100x30',
    )
  })

  test('an element that appeared or went is named', () => {
    const more: Reading = [...reading(50), { name: 'div[note]', box }]
    expect(layoutDrift(reading(50), more)).toBe('div[note] appeared at 20,10 100x30')
    expect(layoutDrift(more, reading(50))).toBe('div[note] disappeared from 20,10 100x30')
    expect(layoutDrift(more, [...reading(50), { name: 'div[tip]', box }])).toBe(
      'div[note] 20,10 100x30 became div[tip]',
    )
  })
})

describe('opensUpward', () => {
  const trigger: Box = { top: 100, left: 0, width: 80, height: 32 }
  const popup: Box = { top: 0, left: 0, width: 200, height: 200 }

  test('upward with room below is a fault', () => {
    expect(opensUpward(trigger, popup, 'top', 800)).toBe(true)
  })

  test('upward with no room below, or downward, is fine', () => {
    expect(opensUpward(trigger, popup, 'top', 339)).toBe(false)
    expect(opensUpward(trigger, popup, 'bottom', 800)).toBe(false)
    expect(opensUpward(trigger, popup, null, 800)).toBe(false)
  })
})
