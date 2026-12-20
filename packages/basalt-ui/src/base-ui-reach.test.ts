/**
 * Base UI is reached from `src/ui` alone: a composite (`src/page`, `src/shell`, `src/core` through
 * its seams) takes a primitive from `src/ui` or a `ui/base-*` seam, so a later swap of the primitive
 * library is one directory. Source text, so a type-only import counts too. Test files are exempt: they
 * may drive Base UI directly.
 */
import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'

const SRC = import.meta.dir
const SOURCE = /\.tsx?$/
const NOT_SOURCE = /\.(test|type-test|type-guard)\.tsx?$|\.d\.ts$/
const BASE_UI = /(?:from|import)\s*\(?\s*['"]@base-ui\/react(?:\/|['"])/

/** Non-test source files under `root` outside `ui/` whose text imports Base UI, relative to `root`. */
const reachers = (root: string): string[] =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => SOURCE.test(f) && !NOT_SOURCE.test(f))
    .filter((f) => f.split(sep)[0] !== 'ui')
    .filter((f) => BASE_UI.test(readFileSync(join(root, f), 'utf8')))

describe('Base UI is reached from src/ui alone', () => {
  test('no non-test source outside src/ui imports @base-ui/react', () => {
    expect(reachers(SRC)).toEqual([])
  })

  test('control: a fixture outside ui/ that imports it is found; ui/ and test files are not', () => {
    const fixture = mkdtempSync(join(tmpdir(), 'base-ui-reach-'))
    try {
      mkdirSync(join(fixture, 'page'))
      mkdirSync(join(fixture, 'ui'))
      const toast = "import { Toast } from '@base-ui/react/toast'\n"
      writeFileSync(join(fixture, 'page', 'toast-host.tsx'), toast)
      writeFileSync(join(fixture, 'page', 'toast-host.test.tsx'), toast)
      writeFileSync(join(fixture, 'ui', 'toast.tsx'), toast)
      expect(reachers(fixture)).toEqual([join('page', 'toast-host.tsx')])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })
})
