import { describe, expect, test } from 'bun:test'
import { edgeSpeed } from './drag-auto-scroll'

describe('edgeSpeed', () => {
  test('is 0 away from both edges', () => {
    expect(edgeSpeed(200, 0, 400)).toBe(0)
    expect(edgeSpeed(57, 0, 400)).toBe(0)
  })

  test('is negative at the start edge and positive at the end edge, fastest at the edge itself', () => {
    expect(edgeSpeed(0, 0, 400)).toBe(-20)
    expect(edgeSpeed(400, 0, 400)).toBe(20)
    expect(edgeSpeed(-30, 0, 400)).toBe(-20)
  })

  test('grows with the depth into the band', () => {
    const shallow = edgeSpeed(10 + 56 - 8, 10, 500)
    expect(Math.abs(shallow)).toBeGreaterThan(1)
    const deep = edgeSpeed(10 + 8, 10, 500)
    expect(deep).toBeLessThan(shallow)
    expect(shallow).toBeLessThan(0)
  })

  test('shrinks the band of a small box to a third, so its middle stays still', () => {
    expect(edgeSpeed(50, 0, 100)).toBe(0)
    expect(edgeSpeed(20, 0, 100)).toBeLessThan(0)
  })
})
