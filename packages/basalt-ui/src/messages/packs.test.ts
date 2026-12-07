/**
 * The language packs. Their completeness is the type (`: BasaltMessages`, which this repo's
 * typecheck holds); here every key is called with sample arguments, and each pack is a leaf that
 * imports types only, so no app ships English twice or a pack it did not ask for.
 */
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createFormat } from '../core/format'
import { en } from '../core/messages'
import type { BasaltMessages } from '../core/messages'
import { de } from './de'
import { es } from './es'
import { fr } from './fr'
import { ptBR } from './pt-br'
import { zhHans } from './zh-hans'

const PACKS: readonly [string, string, BasaltMessages][] = [
  ['de', 'de', de],
  ['es', 'es', es],
  ['fr', 'fr', fr],
  ['pt-br', 'pt-BR', ptBR],
  ['zh-hans', 'zh-Hans', zhHans],
]

/** Enough arguments for any message: numbers print, strings print, spares are ignored. */
const ARGS = [3, 25, 4210, 'x', 'y']

const SRC = join(import.meta.dirname, '..')

function shipped(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : shipped(path)
    return /\.(tsx?|astro)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : []
  })
}

/** An app ships a pack only by importing it: no module of the package may. */
test('no module of the package imports a pack, so an English app builds without one', () => {
  const pack = /(?:from\s+|import\s*\(\s*)['"][^'"]*messages\/(?:de|es|fr|pt-br|zh-hans)['"]/
  const code = (file: string): string =>
    readFileSync(file, 'utf8').replace(/^\s*(\*|\/\/|\/\*).*$/gm, '')
  const importers = shipped(SRC).filter((file) => pack.test(code(file)))
  expect(importers.map((file) => relative(SRC, file))).toEqual([])
})

describe.each(PACKS)('the %s pack', (file, locale, pack) => {
  const f = createFormat({ locale })

  test('has exactly the keys of the English catalog, each of the same kind', () => {
    expect(Object.keys(pack).toSorted()).toEqual(Object.keys(en).toSorted())
    for (const [key, english] of Object.entries(en)) {
      expect(typeof pack[key as keyof BasaltMessages], key).toBe(typeof english)
    }
  })

  test('every message prints text', () => {
    for (const [key, message] of Object.entries(pack) as [string, unknown][]) {
      const text =
        typeof message === 'function'
          ? (message as (...a: unknown[]) => string)(f, ...ARGS)
          : (message as string)
      expect(text.trim(), key).not.toBe('')
      expect(text, key).not.toContain('undefined')
    }
  })

  test('formats every number the English formats', () => {
    const grouped = f.number(12_345)
    const print = (message: unknown): string =>
      typeof message === 'function'
        ? (message as (...a: unknown[]) => string)(f, 12_345, 12_345, 12_345, 12_345, 12_345)
        : ''
    const raw = Object.keys(en).filter((name) => {
      const key = name as keyof BasaltMessages
      let english = ''
      try {
        english = print(en[key])
      } catch {
        return false // a message whose arguments are no numbers
      }
      // A name argument prints raw in both; a count the English groups must be grouped here too.
      const unformatted = (text: string): number => text.split('12345').length - 1
      return english.includes(grouped) && unformatted(print(pack[key])) > unformatted(english)
    })
    expect(raw).toEqual([])
  })

  test('imports types only', () => {
    const source = readFileSync(join(import.meta.dirname, `${file}.ts`), 'utf8')
    const imports = source.match(/^import .*$/gm) ?? []
    expect(imports.filter((line) => !line.startsWith('import type '))).toEqual([])
  })
})
