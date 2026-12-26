import { afterAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { planFold, runFold } from './fold'
import { areaFiles } from './index'
import type { AreaModule } from './lib'
import { effectiveCeiling, readRaiseFiles } from './raises'
import { loadBase } from './ratchet'

const temps: string[] = []
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true })
})

/** One row per shape an area file writes a ceiling in. */
const FIXTURE = `
export const SHARED = 1000 // measured 900

const MAP = { one: 10, 'two-words': 20 }
const NAMES = ['de'] as const
const BY_NAME = { de: 30 }
const measure = () => 0

export const rows = [
  { id: 'literal', order: 1, label: 'a', ceiling: 100, measure },
  { id: 'constant', order: 2, label: 'b', ceiling: SHARED, measure },
  ...Object.entries(MAP).map(([name, ceiling]) => ({ id: \`entry-\${name}\`, order: 3, label: name, ceiling, measure })),
  ...NAMES.map((name) => ({ id: \`element-\${name}\`, order: 4, label: name, ceiling: BY_NAME[name], measure })),
  { id: 'untouched', order: 5, label: 'c', ceiling: 7, measure },
]
`

const raise = (by: number): string => JSON.stringify({ by, reason: 'a test', repo: 'basalt-ui' })

function fixture(source: string, raises: Record<string, readonly string[]>) {
  const dir = mkdtempSync(join(tmpdir(), 'budget-fold-'))
  temps.push(dir)
  const file = join(dir, 'area.ts')
  writeFileSync(file, source)
  const raisesDir = join(dir, 'raises')
  for (const [id, texts] of Object.entries(raises)) {
    mkdirSync(join(raisesDir, id), { recursive: true })
    texts.forEach((text, i) => writeFileSync(join(raisesDir, id, `issue-${i}.json`), text))
  }
  return { dir, file, raisesDir }
}

/** Every row's effective ceiling, the file evaluated from its current text. */
async function ceilings(file: string, raisesDir: string): Promise<Record<string, number>> {
  const module = await loadBase(file, await Bun.file(file).text())
  const raises = readRaiseFiles(raisesDir)
  return Object.fromEntries(
    (module?.rows ?? []).map((row) => [row.id, effectiveCeiling(row.ceiling, raises.get(row.id))]),
  )
}

describe('the fold', () => {
  test('every row keeps its effective ceiling and the raise files go', async () => {
    const { file, raisesDir } = fixture(FIXTURE, {
      literal: [raise(5), raise(6)],
      constant: [raise(1)],
      'entry-two-words': [raise(2)],
      'element-de': [raise(3)],
    })
    const before = await ceilings(file, raisesDir)
    expect(await runFold({ files: [file], raisesDir, log: () => {} })).toBe(0)
    expect(await ceilings(file, raisesDir)).toEqual(before)
    expect(before).toMatchObject({ literal: 111, constant: 1001, 'entry-two-words': 22 })
    expect(readRaiseFiles(raisesDir).size).toBe(0)
    expect(await Bun.file(file).text()).toContain('SHARED = 1001 // measured 900')
  })

  test('a row whose literal it cannot find keeps its files, as does an invalid file', async () => {
    const source = `const half = 50
export const rows = [{ id: 'sum', order: 1, label: 'a', ceiling: half * 2, measure: () => 0 }, { id: 'bad', order: 2, label: 'b', ceiling: 1, measure: () => 0 }]
`
    const { file, raisesDir } = fixture(source, {
      sum: [raise(5)],
      bad: [raise(1), '{}'],
      ghost: [raise(1)],
    })
    const lines: string[] = []
    expect(await runFold({ files: [file], raisesDir, log: (l) => lines.push(l) })).toBe(1)
    expect(await Bun.file(file).text()).toBe(source)
    for (const id of ['sum', 'bad', 'ghost'])
      expect(existsSync(join(raisesDir, id, 'issue-0.json'))).toBe(true)
    expect(lines.join('\n')).toContain('no literal found')
  })

  test('the literal of every row of the real area files is found', async () => {
    const files = areaFiles(join(dirname(import.meta.path), 'areas'))
    const rows = []
    for (const file of files)
      rows.push(...((await import(pathToFileURL(file).href)) as AreaModule).rows)
    const one = new Map([['a.json', raise(1)]])
    const { folded, kept } = await planFold(files, new Map(rows.map((row) => [row.id, one])))
    expect(kept).toEqual([])
    expect([...folded].toSorted()).toEqual(rows.map((r) => [r.id, r.ceiling + 1]).toSorted())
  })
})
