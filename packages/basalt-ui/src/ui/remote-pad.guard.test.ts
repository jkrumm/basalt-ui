/**
 * Compile-time proof of the `remote-pad` guard, checked by `tsc --noEmit`, and a runtime check that
 * the called props pass through and the cva tables resolve.
 */
import { describe, expect, test } from 'bun:test'
import { requiresRemotePad } from './remote-pad.guard'
import { remotePadVariants } from './remote-pad'

describe('remote-pad guard', () => {
  test('every called prop is accepted and the tables resolve', () => {
    const named = (key: string) => ({ key, label: key })
    const dpad = {
      up: named('up'),
      left: named('left'),
      select: named('select'),
      right: named('right'),
      down: named('down'),
    }
    expect(
      requiresRemotePad({ dpad, onKey: () => undefined, 'aria-label': 'TV remote' }).dpad,
    ).toBe(dpad)
    expect(remotePadVariants()).toContain('flex-col')
  })
})
