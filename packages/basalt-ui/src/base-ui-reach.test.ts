/**
 * Base UI and UI SDK, which stand side by side while the parts move, are reached from `src/ui` alone: a composite (`src/page`, `src/shell`, `src/core` through
 * its seams) takes a primitive from `src/ui` or a `ui/base-*` seam, so a later swap of the primitive
 * library is one directory. Source text, so a type-only import counts too. Test files are exempt: they
 * may drive either library directly.
 */
import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'

const SRC = import.meta.dir
const SOURCE = /\.tsx?$/
const NOT_SOURCE = /\.(test|type-test|type-guard)\.tsx?$|\.d\.ts$/
/** A module import: a stylesheet's `@import` (`src/css/generate.ts` writes one) is not one. */
const LIBRARY =
  /(?<!@)\b(?:from|import)\s*\(?\s*['"]@(?:base-ui\/react|ui-sdk\/(?:react|core))(?:\/|['"])/

/** Non-test source files under `root` outside `ui/` whose text imports either library, relative to `root`. */
const reachers = (root: string): string[] =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => SOURCE.test(f) && !NOT_SOURCE.test(f))
    .filter((f) => f.split(sep)[0] !== 'ui')
    .filter((f) => LIBRARY.test(readFileSync(join(root, f), 'utf8')))

/** A library's `internals/` path is private: it moves in any release, with no notice. */
const DEEP =
  /(?<!@)\b(?:from|import)\s*\(?\s*['"]@(?:base-ui|ui-sdk)\/[^'"]*\/internals\/[^'"]*['"]/

const deep = (root: string): string[] =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => SOURCE.test(f) && !NOT_SOURCE.test(f))
    .filter((f) => DEEP.test(readFileSync(join(root, f), 'utf8')))

describe('the primitive libraries are reached from src/ui alone', () => {
  test('no source imports a private path of either library, src/ui included', () => {
    expect(deep(SRC)).toEqual([])
  })

  test('control: a fixture that imports a private path is found', () => {
    const fixture = mkdtempSync(join(tmpdir(), 'base-ui-deep-'))
    try {
      writeFileSync(
        join(fixture, 'bridge.ts'),
        "import { useX } from '@base-ui/react/internals/field-root-context'\n",
      )
      writeFileSync(join(fixture, 'field.tsx'), "import { Field } from '@ui-sdk/react/field'\n")
      expect(deep(fixture)).toEqual(['bridge.ts'])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  test('no non-test source outside src/ui imports @base-ui/react or @ui-sdk/*', () => {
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
      const sdk = {
        'layer.ts': "import { bindPersistentLayer } from '@ui-sdk/core/overlays'\n",
        'lazy.ts': "export const load = () => import('@ui-sdk/react/toast')\n",
        'sheet.ts': 'export const css = "@import \'@ui-sdk/core/layer.css\';"\n',
      }
      for (const [file, text] of Object.entries(sdk))
        writeFileSync(join(fixture, 'page', file), text)
      writeFileSync(join(fixture, 'ui', 'select.tsx'), sdk['lazy.ts'])
      expect(reachers(fixture).toSorted()).toEqual(
        ['layer.ts', 'lazy.ts', 'toast-host.tsx'].map((file) => join('page', file)),
      )
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })
})
