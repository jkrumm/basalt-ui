/**
 * An unedited eject keeps every slot `SLOTS` lists for it, a slot it hands on through a re-export of a
 * sibling primitive (`select` and `NativeSelect`) included, so `doctor` stays quiet.
 */
import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ejectedSource, readSeed, seedNames } from '../merge/seed'
import { droppedSlots } from './dropped-slots'

const PKG_ROOT = join(import.meta.dir, '..', '..', '..')

describe('droppedSlots', () => {
  test('is empty over the ejected source of every seed', () => {
    const dropped = seedNames(PKG_ROOT).flatMap((name) => {
      const seed = readSeed(PKG_ROOT, name)
      const out = seed === null ? null : ejectedSource(seed.seed)
      if (out === null || !('text' in out)) return [`${name}: no ejected source`]
      return droppedSlots(name, out.text, PKG_ROOT).map((slot) => `${name}: ${slot}`)
    })
    expect(dropped).toEqual([])
  })

  test('a type-only re-export keeps no slot', () => {
    const text = "export type { NativeSelectProps } from 'basalt-ui/ui/native-select'"
    expect(droppedSlots('select', text, PKG_ROOT)).toContain('native-select')
  })

  test('an import of a core module keeps the slots it renders', () => {
    const text = "import { FrameHeadBand } from 'basalt-ui/core/frame-head'"
    expect(droppedSlots('card', text, PKG_ROOT)).not.toContain('card-band')
  })

  test('a core module that names a slot only in a selector does not hand it on', () => {
    const root = mkdtempSync(join(tmpdir(), 'dropped-slots-'))
    try {
      mkdirSync(join(root, 'src', 'core'), { recursive: true })
      writeFileSync(
        join(root, 'src', 'core', 'selector.tsx'),
        'export const sel = \'[data-slot="card-band"]\'\n',
      )
      const text = "import { sel } from 'basalt-ui/core/selector'"
      expect(droppedSlots('card', text, root)).toContain('card-band')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
