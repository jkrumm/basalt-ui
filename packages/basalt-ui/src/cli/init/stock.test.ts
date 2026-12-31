import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { isStock } from './stock'
import type { StockKind } from './stock'

const FIXTURES = resolve(import.meta.dir, '../../../tests/fixtures/stock')
const VITE = 'create-vite-react-ts'

const FILES: [StockKind, string][] = [
  ['vite.config', `${VITE}/vite.config.ts`],
  ['index.html', `${VITE}/index.html`],
  ['main.tsx', `${VITE}/src/main.tsx`],
  ['App.tsx', `${VITE}/src/App.tsx`],
  ['App.css', `${VITE}/src/App.css`],
  ['index.css', `${VITE}/src/index.css`],
  ['.oxlintrc.json', `${VITE}/.oxlintrc.json`],
  ['astro.config', 'create-astro/minimal.astro.config.mjs'],
  ['astro.config', 'create-astro/framework-react.astro.config.mjs'],
  ['index.astro', 'create-astro/minimal.index.astro'],
]

const read = (file: string): string => readFileSync(resolve(FIXTURES, file), 'utf8')

describe('isStock', () => {
  it.each(FILES)('recognises the %s fixture %s', (kind, file) => {
    expect(isStock(kind, read(file))).toBe(true)
  })

  it.each(FILES)('rejects %s %s with one character changed', (kind, file) => {
    const text = read(file)
    const at = text.search(/[a-z]/)
    const changed = `${text.slice(0, at)}X${text.slice(at + 1)}`
    expect(isStock(kind, changed)).toBe(false)
  })

  it('reads through CRLF, trailing blanks and a different <title>', () => {
    const html = read(`${VITE}/index.html`)
    expect(isStock('index.html', html.replace('Vite + React + TS', 'my-app'))).toBe(true)
    expect(isStock('index.html', html.replaceAll('\n', ' \r\n'))).toBe(true)
  })

  it('never takes one kind for another', () => {
    expect(isStock('App.css', read(`${VITE}/src/index.css`))).toBe(false)
  })
})
