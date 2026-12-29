import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { Window } from 'happy-dom'
import { compile } from 'tailwindcss'

const dir = import.meta.dir
const require = createRequire(import.meta.url)
const tailwindIndex = join(dirname(require.resolve('tailwindcss/package.json')), 'index.css')

/** The sheets in the order given, each relative to this folder, compiled for the one candidate. */
async function build(sheets: string[]): Promise<string> {
  const source = sheets.map((path) => `@import '${path}';`).join('\n')
  const { build: run } = await compile(source, {
    base: dir,
    loadStylesheet: async (id, base) => {
      if (id.startsWith('@ui-sdk/')) {
        const path = require.resolve(id)
        return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
      }
      const stub = id.startsWith('@fontsource-variable/')
      const path = id === 'tailwindcss' ? tailwindIndex : resolve(base, id)
      return {
        path: stub ? id : path,
        base: stub ? base : dirname(path),
        content: stub ? '' : readFileSync(path, 'utf8'),
      }
    },
  })
  return run(['data-selected:bg-primary'])
}

/** The selector the compiled sheet gives the candidate, as written. */
function selectorOf(css: string): string {
  const selector = css.match(/(\.data-selected\\:bg-primary[^{]*)\{/)?.[1]?.trim()
  if (selector === undefined) throw new Error('data-selected:bg-primary was not emitted')
  return selector
}

/** Whether the selector matches a span with that data-selected value (null: no attribute). */
function matches(selector: string, value: string | null): boolean {
  const el = new Window().document.createElement('span')
  el.className = 'data-selected:bg-primary'
  if (value !== null) el.setAttribute('data-selected', value)
  return el.matches(selector)
}

const TAILWIND = './tailwind.css'
const BRIDGE = './bridge.css'
const SHADCN = '../../test/fixtures/bridge/shadcn.stub.css'

describe('data-selected beside shadcn/tailwind.css', () => {
  test('bridge.css after shadcn: a basalt part (empty) and shadcn ("true") match, "false" does not', async () => {
    const selector = selectorOf(await build([TAILWIND, SHADCN, BRIDGE]))
    expect(matches(selector, '')).toBe(true)
    expect(matches(selector, 'true')).toBe(true)
    expect(matches(selector, 'false')).toBe(false)
    expect(matches(selector, null)).toBe(false)
  })

  test('the reverse order keeps shadcn variant: a later @custom-variant wins', async () => {
    const selector = selectorOf(await build([TAILWIND, BRIDGE, SHADCN]))
    expect(matches(selector, '')).toBe(false)
    expect(matches(selector, 'true')).toBe(true)
  })
})
