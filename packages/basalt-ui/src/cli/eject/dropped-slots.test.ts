/**
 * An unedited eject keeps every slot `SLOTS` lists for it, a slot it hands on through a re-export of a
 * sibling primitive (`select` and `NativeSelect`) included, so `doctor` stays quiet.
 */
import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'

import { ejectedSource, readSeed } from '../merge/seed'
import { droppedSlots } from './dropped-slots'

const PKG_ROOT = join(import.meta.dir, '..', '..', '..')

describe('droppedSlots', () => {
  test('is empty over the ejected source of select and native-select', () => {
    const dropped = ['select', 'native-select'].flatMap((name) => {
      const seed = readSeed(PKG_ROOT, name)
      const out = seed === null ? null : ejectedSource(seed.seed)
      if (out === null || !('text' in out)) return [`${name}: no ejected source`]
      return droppedSlots(name, out.text).map((slot) => `${name}: ${slot}`)
    })
    expect(dropped).toEqual([])
  })

  test('a type-only re-export keeps no slot', () => {
    const text = "export type { NativeSelectProps } from 'basalt-ui/ui/native-select'"
    expect(droppedSlots('select', text)).toContain('native-select')
  })
})
