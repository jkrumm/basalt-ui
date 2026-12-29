/**
 * Compile-time proof of the `suggest-input` guard, checked by `tsc --noEmit`, and a runtime check
 * that the called props pass through and the cva tables resolve.
 */
import { describe, expect, test } from 'bun:test'
import { requiresSuggestInput } from './suggest-input.guard'
import { suggestInputVariants } from './suggest-input'

describe('suggest-input guard', () => {
  test('every called prop is accepted and the tables resolve', () => {
    const props = {
      'aria-label': 'Search',
      value: 'a',
      onValueChange: () => undefined,
      suggestions: [] as [],
    }
    expect(requiresSuggestInput(props).value).toBe('a')
    expect(suggestInputVariants()).toContain('relative')
  })
})
