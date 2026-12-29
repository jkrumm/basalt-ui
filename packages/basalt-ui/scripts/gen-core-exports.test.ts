import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'

import type { Manifest } from './gen-core-exports'
import {
  coreEntry,
  ejectedCoreImports,
  reconcileCoreExports,
  renderPackageJson,
  serialize,
  wantedCoreExports,
} from './gen-core-exports'

const PKG_ROOT = join(import.meta.dir, '..')
const PKG_JSON_TEXT = readFileSync(join(PKG_ROOT, 'package.json'), 'utf8')

function manifestOf(exports: Record<string, unknown>): Manifest {
  return { name: 'fixture', exports }
}

describe('wantedCoreExports', () => {
  test('keeps the two named exceptions even when no seed imports them', () => {
    expect(wantedCoreExports([])).toEqual(['./core/chord-keys', './core/slug'])
  })

  test('adds a derived module once, sorted with the exceptions', () => {
    expect(wantedCoreExports(['./core/cn', './core/slug'])).toEqual([
      './core/chord-keys',
      './core/cn',
      './core/slug',
    ])
  })
})

describe('reconcileCoreExports', () => {
  test('a missing entry joins the block, and the other keys keep their order', () => {
    const before = manifestOf({
      '.': './index.js',
      './core/a': coreEntry('./core/a'),
      './ui/*': null,
    })
    const result = reconcileCoreExports(before, ['./core/a', './core/b'])
    expect(result.missing).toEqual(['./core/b'])
    expect(result.surplus).toEqual([])
    expect(Object.keys(result.manifest.exports)).toEqual(['.', './core/a', './core/b', './ui/*'])
    expect(result.manifest.exports['./core/b']).toEqual(coreEntry('./core/b'))
  })

  test('a surplus entry leaves the block and the others stay', () => {
    const before = manifestOf({
      './core/a': coreEntry('./core/a'),
      './core/old': coreEntry('./core/old'),
      './ui/*': null,
    })
    const result = reconcileCoreExports(before, ['./core/a'])
    expect(result.surplus).toEqual(['./core/old'])
    expect(Object.keys(result.manifest.exports)).toEqual(['./core/a', './ui/*'])
  })

  test('an entry that points elsewhere is set to its built module', () => {
    const before = manifestOf({
      './core/a': { types: './src/a.ts', import: './src/a.ts', default: './src/a.ts' },
    })
    const result = reconcileCoreExports(before, ['./core/a'])
    expect(result.retargeted).toEqual(['./core/a'])
    expect(result.manifest.exports['./core/a']).toEqual(coreEntry('./core/a'))
  })

  test('a wildcard core key is surplus, so no `./core/*` ever comes back', () => {
    const before = manifestOf({ './core/*': { import: './dist/core/*.js' } })
    expect(reconcileCoreExports(before, []).surplus).toEqual(['./core/*'])
  })

  test('a tree already in sync comes back with no finding and the same text', () => {
    const text = serialize(
      manifestOf({ '.': './index.js', './core/a': coreEntry('./core/a'), './ui/*': null }),
    )
    const { text: next, reconcile } = renderPackageJson(text, ['./core/a'])
    expect(reconcile.missing).toEqual([])
    expect(reconcile.surplus).toEqual([])
    expect(reconcile.retargeted).toEqual([])
    expect(next).toBe(text)
  })
})

describe('the package on this tree', () => {
  test('package.json is byte for byte what the script writes from the seeds', () => {
    const wanted = wantedCoreExports(ejectedCoreImports(PKG_ROOT))
    expect(renderPackageJson(PKG_JSON_TEXT, wanted).text).toBe(PKG_JSON_TEXT)
  })
})
