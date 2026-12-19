/**
 * Compile-time proof of the `smart-input` guard, checked by `tsc --noEmit`, and a runtime check
 * that the called props pass through.
 */
import { describe, expect, test } from 'bun:test'
import { requiresSmartInput } from './smart-input.guard'

describe('smart-input guard', () => {
  test('every called prop is accepted', () => {
    const tokens = [{ start: 0, end: 2, tone: 'brand' as const }]
    const triggers = [{ char: '#', options: () => [{ id: 'a', label: 'A' }], onPick: () => '#A ' }]
    const called = requiresSmartInput({
      value: '#a',
      onValueChange: () => undefined,
      'aria-label': 'Add a task',
      tokens,
      triggers,
    })
    expect(called.tokens).toBe(tokens)
    expect(called.triggers).toBe(triggers)
  })
})
