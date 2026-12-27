/**
 * `src/core` reaches Base UI and UI SDK only through `src/ui/base-<primitive>.ts`
 * (docs/v3/ARCHITECTURE.md, the declared L1 exceptions), so a later swap of the primitive library
 * is one directory. Each seam
 * module re-exports one primitive of one library and nothing else (it keeps its `base-` name when it
 * moves to UI SDK: `./ui/*` is a wildcard export, so a new name would be public): a bundler splits by module, and a seam that
 * re-exported two would merge their chunks into one first load.
 *
 * Source text, so a type-only import counts too and the test fails when the import is written;
 * `scripts/check-dist-layering.mjs` holds the same edge on the built graph.
 */
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const CORE = import.meta.dir
const UI = join(CORE, '..', 'ui')
const SOURCE = /\.tsx?$/
const NOT_SOURCE = /\.(test|type-test|type-guard)\.tsx?$|\.d\.ts$/
const SPECIFIER = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g
const LIBRARY = /^@(?:base-ui\/react|ui-sdk\/(?:react|core))(\/|$)/

/** The core sources, by path and text, that import a primitive library themselves. */
const offendersIn = (files: Readonly<Record<string, string>>): string[] =>
  Object.keys(files).filter((path) => specifiersOf(files[path] ?? '').some((s) => LIBRARY.test(s)))

/** Whether a seam's specifiers are its one primitive, from either library. */
const isOnePrimitive = (seam: string, specs: readonly string[]): boolean => {
  const primitive = seam.slice('base-'.length, -'.ts'.length)
  return (
    specs.length === 1 &&
    [`@base-ui/react/${primitive}`, `@ui-sdk/react/${primitive}`].includes(specs[0] ?? '')
  )
}

const specifiersOf = (text: string): string[] =>
  [...text.matchAll(SPECIFIER)].map((m) => m[1] ?? '')
const specifiers = (file: string): string[] => specifiersOf(readFileSync(file, 'utf8'))

const sources = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => SOURCE.test(f) && !NOT_SOURCE.test(f))
    .map((f) => join(dir, f))

const SEAMS = readdirSync(UI).filter((f) => /^base-[a-z-]+\.ts$/.test(f))

describe('src/core reaches the primitive libraries through the ui/base-* seam', () => {
  test('the seam modules exist', () => {
    expect(SEAMS).toEqual(
      expect.arrayContaining([
        'base-autocomplete.ts',
        'base-combobox.ts',
        'base-popover.ts',
        'base-tooltip.ts',
      ]),
    )
  })

  test('no core module imports @base-ui/react or @ui-sdk/* itself', () => {
    const files = sources(CORE).map((file) => [relative(CORE, file), readFileSync(file, 'utf8')])
    expect(offendersIn(Object.fromEntries(files) as Record<string, string>)).toEqual([])
  })

  test('control: a core module that imports either library is an offender', () => {
    expect(
      offendersIn({
        'base.ts': "import { Menu } from '@base-ui/react/menu'",
        'sdk.ts': "import type { Menu } from '@ui-sdk/react/menu'",
        'layer.ts': "import { bindPersistentLayer } from '@ui-sdk/core/overlays'",
        'seam.ts': "import { Menu } from '../ui/base-menu'",
      }),
    ).toEqual(['base.ts', 'sdk.ts', 'layer.ts'])
  })

  test('control: a seam holds one primitive of its own name, from one library', () => {
    expect(isOnePrimitive('base-menu.ts', ['@ui-sdk/react/menu'])).toBe(true)
    expect(isOnePrimitive('base-menu.ts', ['@ui-sdk/react/popover'])).toBe(false)
    expect(isOnePrimitive('base-menu.ts', ['@base-ui/react/menu', '@ui-sdk/react/menu'])).toBe(
      false,
    )
  })

  for (const seam of SEAMS) {
    test(`ui/${seam} re-exports one primitive and nothing else`, () => {
      const specs = specifiers(join(UI, seam))
      expect({ specs, one: isOnePrimitive(seam, specs) }).toEqual({ specs, one: true })
    })
  }
})
