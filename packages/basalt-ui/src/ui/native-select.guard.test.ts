/**
 * Compile-time proof of the `native-select` guard, checked by `tsc --noEmit`.
 */
import { describe, expect, test } from 'bun:test'
import { nativeSelectVariants } from './native-select'
import { requiresNativeSelect } from './native-select.guard'

describe('native-select guard', () => {
  test('every called prop is accepted and the table resolves', () => {
    expect(requiresNativeSelect({ name: 'stage', disabled: true })).toEqual({
      name: 'stage',
      disabled: true,
    })
    expect(nativeSelectVariants()).toContain('appearance-none')
    expect(nativeSelectVariants()).toContain('h-ctl')
    expect(nativeSelectVariants()).not.toContain('pointer-coarse:text-base')
  })
})
