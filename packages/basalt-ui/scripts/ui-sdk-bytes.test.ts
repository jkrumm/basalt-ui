import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import before from './ui-sdk-bytes.json'
import { firstLoadBytes, GROUPS, growthOf, PAGE_BYTES, run } from './ui-sdk-bytes'
import type { Figures } from './ui-sdk-bytes'

const SRC = join(import.meta.dir, '..', 'src')
const figures = (over: Partial<Figures>): (() => Promise<Figures>) => {
  const all = { before: 1000, after: 1000, baseUi: 50_000, uiSdk: 50_000, ...over }
  return () => Promise.resolve(all)
}

describe('the stop', () => {
  test('a group over 15 % of the page exits 1 and says so', async () => {
    const { code, text } = await run(['select'], figures({ uiSdk: 50_000 + 29_978 }))
    expect(code).toBe(1)
    expect(text).toContain('+29978 B first load, 15.0 % of the 25-part page (199847 B)')
    expect(text).toContain('over the 15 % stop')
  })

  test('29977 B is inside it', async () => {
    const { code, text } = await run(['select'], figures({ uiSdk: 50_000 + 29_977 }))
    expect(code).toBe(0)
    expect(text).not.toContain('stop')
  })

  test('code basalt deletes pays for a larger library', () => {
    const { bytes, stops } = growthOf({ before: 9000, after: 2000, baseUi: 0, uiSdk: 30_000 })
    expect({ bytes, stops }).toEqual({ bytes: 23_000, stops: false })
  })

  test('an unknown group and a stray flag are a wrong call, not a pass', async () => {
    for (const args of [
      [],
      ['selct'],
      ['toString'],
      ['select', '--befor'],
      ['select', '--before', 'x'],
    ]) {
      expect((await run(args, figures({}))).code).toBe(2)
    }
  })

  test('the page is the ceiling the plan names', () => {
    expect(PAGE_BYTES).toBe(199_847)
  })
})

test('first load is the entry and its static imports, never a lazy chunk', () => {
  const chunk = (fileName: string, isEntry: boolean, imports: string[]) => ({
    fileName,
    isEntry,
    imports,
    code: fileName.repeat(50),
  })
  const [entry, shared, lazy] = [
    chunk('entry.js', true, ['shared.js']),
    chunk('shared.js', false, ['entry.js']),
    chunk('lazy.js', false, ['shared.js']),
  ]
  const bytes = (chunks: unknown[]) => firstLoadBytes({ chunks, graph: [] } as never)
  expect(bytes([entry, shared, lazy])).toBe(bytes([entry, shared]))
  expect(bytes([entry, shared])).toBeGreaterThan(bytes([entry]))
})

describe('the groups', () => {
  test('each has its "before"', () => {
    expect(Object.keys(before).toSorted()).toEqual(Object.keys(GROUPS).toSorted())
  })

  test('name every Base UI entry src/ui imports, once, and only modules that exist', () => {
    const importsOf = (file: string): string[] =>
      [
        ...readFileSync(join(SRC, 'ui', file), 'utf8').matchAll(
          /from '@base-ui\/react\/([a-z-]+)'/g,
        ),
      ].map((match) => match[1] ?? '')
    // `internals` is a deep import and `use-render` a helper: neither is an entry a page loads.
    const entries = readdirSync(join(SRC, 'ui'))
      .filter((file) => /^[a-z-]+\.tsx?$/.test(file))
      .flatMap(importsOf)
      .filter((entry) => !['internals', 'use-render'].includes(entry))
    const grouped = Object.values(GROUPS).flatMap((group) => group.base)
    expect(new Set(grouped).size).toBe(grouped.length)
    expect([...new Set(entries)].filter((entry) => !grouped.includes(entry))).toEqual([])
    for (const path of Object.values(GROUPS).flatMap((group) => group.modules)) {
      expect({ path, exists: existsSync(join(SRC, `${path}.tsx`)) }).toEqual({ path, exists: true })
    }
  })
})
