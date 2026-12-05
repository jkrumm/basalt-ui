/**
 * A width in `ch` on an entity and a meter column (Issue 5088): the column's floor in a card the
 * width of a phone, never under its own header.
 */
import { describe, expect, test } from 'bun:test'
import { planTable } from './plan'
import { col, specOf } from './kinds'

type Vote = { card: string; names: string; share: number }
const c = col<Vote>()

describe('the width of an entity and a meter column', () => {
  test('a number is the entity floor in ch, still flexible', () => {
    expect(specOf(c.entity('card', { width: 12 })).width).toEqual({ ch: 12, flex: true })
  })

  test('an entity without a width keeps its kind width', () => {
    expect(specOf(c.entity('card')).width).toEqual({ ch: 18, flex: true })
  })

  test('a width under the header is lifted to the header', () => {
    const width = specOf(c.entity('card', { header: 'Card of the round', width: 3 })).width
    expect(width).not.toBe('icon')
    expect(width === 'icon' ? 0 : width.ch).toBeGreaterThan(3)
  })

  test('a number is the meter width in ch', () => {
    expect(specOf(c.meter('share', { width: 12 })).width).toEqual({ ch: 12, flex: false })
    expect(specOf(c.meter('share')).width).toEqual({ ch: 14, flex: false })
  })

  test('a name, a text cell and a meter at priority 2 plan into 352 px', () => {
    const plan = planTable<Vote>([
      c.entity('card', { header: 'Card', width: 8 }),
      c.cell('names', { value: (r) => r.names, text: (v) => v, render: (v) => v }),
      c.meter('share', { header: 'Share', priority: 2, width: 8 }),
    ])
    const floor = plan.columns.reduce((sum, column) => sum + column.minPx, 0)
    expect(floor).toBeLessThanOrEqual(352)
  })

  test('a zero, a negative or a word is refused', () => {
    expect(() => c.entity('card', { width: 0 })).toThrow('width in ch above 0')
    expect(() => c.meter('share', { width: -2 })).toThrow('width in ch above 0')
    expect(() => c.meter('share', { width: 'content' as unknown as number })).toThrow(
      'width in ch above 0',
    )
    expect(() => c.entity('card', { width: 'wide' as unknown as 'content' })).toThrow(
      '"content" or a width in ch above 0',
    )
  })
})
