/**
 * Every custom property the package declares or reads is `--basalt-*`, bar the three groups of
 * `custom-property-allowlist.ts`; and every `--basalt-*` name that is not a token is a
 * `PART_VARS` row, so the name check accepts exactly what the package spells.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Glob } from 'bun'

import { tokenNames } from '../src/tokens/emit'
import { PART_VARS } from '../src/tokens/part-vars'
import {
  ARCHIFY_FILES,
  ARCHIFY_NAMES,
  FOREIGN,
  INSTANCE_INPUTS,
  TAILWIND_THEME,
} from './custom-property-allowlist'

const ROOT = resolve(import.meta.dirname, '..')
/** Tests and fixtures spell wrong names on purpose; the CLI and the linters spell an app's. */
const SKIPPED_FILE = /\.(?:test|cases|type-guard)\.|^src\/(?:cli|lint)\//

const sources = (pattern: string): { file: string; text: string }[] =>
  [...new Glob(pattern).scanSync(ROOT)]
    .filter((file) => !SKIPPED_FILE.test(file))
    .map((file) => ({
      file,
      text: readFileSync(resolve(ROOT, file), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, ''),
    }))

/** Inputs an app may set that only a generated sheet reads, so no source outside `src/css` spells them. */
const SHEET_INPUTS = ['--basalt-beam-ink']
const NAME = '(--[A-Za-z][\\w-]*)'
/** A stylesheet's declaration, `var()` read or `@property`. */
const IN_CSS = [
  new RegExp(`(?<![\\w-])${NAME}(?=\\*?\\s*:(?!:))`, 'g'),
  new RegExp(`var\\(\\s*${NAME}`, 'g'),
  new RegExp(`@property\\s+${NAME}`, 'g'),
]
/**
 * A script's: `var(--x)`, a class that reads it (`w-(--x)`, `(length:--x)`) or declares it
 * (`[--x:4px]`), a style key (`'--x': v`, `['--x' as string]`) and the CSSOM calls.
 */
const IN_SCRIPT = [
  new RegExp(`var\\(\\s*${NAME}`, 'g'),
  new RegExp(`-\\((?:[a-z-]+:)?${NAME}\\)`, 'g'),
  new RegExp(`\\[${NAME}(?=[:\\]])`, 'g'),
  new RegExp(`['"]${NAME}['"](?=\\s*(?::|\\]| as\\b))`, 'g'),
  new RegExp(`(?:set|get|remove)Property(?:Value)?\\(\\s*['"]${NAME}`, 'g'),
]

const allowed = (name: string, file: string): boolean =>
  name.startsWith('--basalt-') ||
  (ARCHIFY_FILES.includes(file) && ARCHIFY_NAMES.has(name)) ||
  INSTANCE_INPUTS.has(name) ||
  [...TAILWIND_THEME, ...FOREIGN].some((pattern) => pattern.test(name))

function strays(pattern: string, forms: readonly RegExp[]): string[] {
  const out = new Set<string>()
  for (const { file, text } of sources(pattern)) {
    for (const form of forms) {
      for (const match of text.matchAll(form)) {
        const name = match[1] as string
        if (!allowed(name, file)) out.add(`${file} ${name}`)
      }
    }
  }
  return [...out].toSorted()
}

describe('custom properties', () => {
  test('a stylesheet declares and reads only --basalt-* and allowlisted names', () => {
    expect(strays('src/**/*.css', IN_CSS)).toEqual([])
  })

  test('a class string or style object spells only --basalt-* and allowlisted names', () => {
    expect(strays('src/**/*.{ts,tsx,astro}', IN_SCRIPT)).toEqual([])
  })

  test('PART_VARS is exactly the --basalt-* names the source spells beyond the tokens', () => {
    const tokens = new Set(tokenNames())
    const spelled = new Set<string>(SHEET_INPUTS)
    const sheet = readFileSync(resolve(ROOT, 'src/css/static.css'), 'utf8')
    for (const name of SHEET_INPUTS) expect(sheet).toContain(`var(${name},`)
    // `src/tokens` and `src/css` hold the token table, its 2.x predecessor and the generated sheets;
    // `src/css/base.css` is the one hand-written sheet there, so it is read like any source.
    for (const { file, text } of sources('src/**/*.{ts,tsx,css,astro}')) {
      if (/^src\/(?:tokens|css)\//.test(file) && file !== 'src/css/base.css') continue
      for (const [name] of text.matchAll(/--basalt-[a-z0-9]+(?:-[a-z0-9]+)*(?![\w-]|\$\{)/g)) {
        if (!tokens.has(name)) spelled.add(name)
      }
    }
    expect([...PART_VARS].toSorted()).toEqual([...spelled].toSorted())
  })
})
