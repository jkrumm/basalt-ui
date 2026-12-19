/**
 * `src/core` outside `core/list` reaches Base UI only through `src/ui/base-<primitive>.ts`
 * (docs/v3/ARCHITECTURE.md, the declared L1 exceptions), so a later swap of the primitive library
 * is one directory. Each seam
 * module re-exports one primitive and nothing else: a bundler splits by module, and a seam that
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
const BASE_UI = /^@base-ui\/react(\/|$)/

/** The declared exception still to fold: the list engine (row loop-sdk-seam-list). */
const NOT_YET_FOLDED = /^list\//

const specifiers = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(SPECIFIER)].map((m) => m[1] ?? '')

const sources = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => SOURCE.test(f) && !NOT_SOURCE.test(f))
    .map((f) => join(dir, f))

const SEAMS = readdirSync(UI).filter((f) => /^base-[a-z-]+\.ts$/.test(f))

describe('src/core reaches Base UI through the ui/base-* seam', () => {
  test('the seam modules exist', () => {
    expect(SEAMS).toEqual(expect.arrayContaining(['base-popover.ts', 'base-tooltip.ts']))
  })

  test('no core module imports @base-ui/react itself', () => {
    const offenders = sources(CORE)
      .map((file) => relative(CORE, file))
      .filter((rel) => !NOT_YET_FOLDED.test(rel))
      .filter((rel) => specifiers(join(CORE, rel)).some((s) => BASE_UI.test(s)))
    expect(offenders).toEqual([])
  })

  for (const seam of SEAMS) {
    test(`ui/${seam} re-exports one Base UI primitive and nothing else`, () => {
      const specs = specifiers(join(UI, seam))
      expect(specs).toEqual([`@base-ui/react/${seam.slice('base-'.length, -'.ts'.length)}`])
    })
  }
})
