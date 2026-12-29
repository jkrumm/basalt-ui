/**
 * The exports map is an explicit list. `./core/*` publishes exactly the modules an ejected primitive
 * imports (the specifiers `ejectedSource` and `ejectedGuard` write), so every other core module stays
 * internal and can change without breaking an ejected file; a module an earlier seed imported, or one a
 * sibling consumer shares, stays published. `scripts/gen-core-exports.ts` writes those entries, and this
 * test holds the file to the same list. `./ui/*` resolves a primitive and never a guard, a test helper
 * or the generated slot table.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'

import { ejectedCoreImports, wantedCoreExports } from '../scripts/gen-core-exports'

const PKG_ROOT = join(import.meta.dir, '..')
const manifest = JSON.parse(readFileSync(join(PKG_ROOT, 'package.json'), 'utf8')) as {
  exports: Record<string, unknown>
}
const keys = Object.keys(manifest.exports)

describe('exports map', () => {
  test('./core/* lists exactly the modules an ejected primitive imports', () => {
    const published = keys.filter((k) => k.startsWith('./core/')).toSorted()
    expect(published).not.toContain('./core/*')
    expect(published).toEqual(wantedCoreExports(ejectedCoreImports(PKG_ROOT)))
  })

  test('every published core path points at its own built module', () => {
    for (const key of keys.filter((k) => k.startsWith('./core/'))) {
      const stem = key.slice('./core/'.length)
      expect(manifest.exports[key]).toEqual({
        types: `./dist/core/${stem}.d.ts`,
        import: `./dist/core/${stem}.js`,
        default: `./dist/core/${stem}.js`,
      })
    }
  })

  test('./ui/* hides guards, the Base UI seams, test helpers, the slot table and the old stub barrel', () => {
    for (const key of [
      './ui/*.guard',
      './ui/base-autocomplete',
      './ui/base-combobox',
      './ui/base-drawer',
      './ui/base-toast',
      './ui/base-tooltip',
      './ui/guard-completeness',
      './ui/index',
      './ui/primitive.contract',
      './ui/slots',
    ]) {
      expect(manifest.exports[key]).toBeNull()
    }
  })

  test('no wildcard other than ./ui/* and ./configs/* is published', () => {
    expect(keys.filter((k) => k.includes('*') && manifest.exports[k] !== null)).toEqual([
      './ui/*',
      './configs/*',
    ])
  })
})
