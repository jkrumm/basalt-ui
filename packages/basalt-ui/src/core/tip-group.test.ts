import { afterEach, describe, expect, test } from 'bun:test'
import { createTipClock } from './rich-tooltip'

const realNow = Date.now
let now = 0
const at = (ms: number): void => {
  now = ms
  Date.now = () => now
}
afterEach(() => {
  Date.now = realNow
})

describe('a tip group clock', () => {
  test('a tip waits its delay until a grouped tip closes', () => {
    at(0)
    const clock = createTipClock(400)
    expect(clock.wait(600)).toBe(600)
  })

  test('a tip that opens within the timeout of a close waits no delay', () => {
    at(1000)
    const clock = createTipClock(400)
    clock.closed()
    at(1100)
    expect(clock.wait(600)).toBe(0)
  })

  test('after the timeout the delay is back', () => {
    at(1000)
    const clock = createTipClock(400)
    clock.closed()
    at(1400)
    expect(clock.wait(600)).toBe(600)
  })
})
