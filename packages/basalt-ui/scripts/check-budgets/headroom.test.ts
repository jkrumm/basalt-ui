/**
 * The byte headroom: a byte row fails only more than 128 bytes over its ceiling, a count row one
 * over, and `--write` leaves a raise file the gate accepts once its reason is filled.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { areaFiles, runBudgets } from './index'
import type { AreaModule } from './lib'

describe('byte headroom', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'check-budgets-headroom-'))
  afterAll(() => rmSync(scratch, { recursive: true, force: true }))

  /** One area with one row at ceiling 1000 that measures `value`. */
  function fixture(value: number, unit: 'bytes' | 'count') {
    const dir = mkdtempSync(join(scratch, 'f-'))
    mkdirSync(join(dir, 'areas'))
    const flag = unit === 'bytes' ? "unit: 'bytes', " : ''
    writeFileSync(
      join(dir, 'areas/fix.ts'),
      `export const rows = [{ id: 'r', ${flag}order: 1, label: 'r', ceiling: 1000, measure: () => ${value} }]\n`,
    )
    return { areasDir: join(dir, 'areas'), raisesDir: join(dir, 'raises') }
  }

  async function gate(dirs: ReturnType<typeof fixture>, write = false) {
    const lines: string[] = []
    const code = await runBudgets({
      ...dirs,
      write,
      name: 'issue-1',
      reportOnly: false,
      log: (line) => lines.push(line),
      readBase: () => null,
      readBaseRaises: () => new Map(),
    })
    return { code, out: lines.join('\n') }
  }

  const fileIn = (raisesDir: string) => join(raisesDir, 'r/issue-1.json')

  test('128 bytes over passes and is named, 129 fails', async () => {
    const near = await gate(fixture(1128, 'bytes'))
    expect(near.code).toBe(0)
    expect(near.out).toContain('within the 128 B headroom: r +128')
    expect((await gate(fixture(1129, 'bytes'))).code).toBe(1)
  })

  test('a count one over fails', async () => {
    expect((await gate(fixture(1001, 'count'))).code).toBe(1)
  })

  test('--write makes a file the gate accepts once the reason is filled', async () => {
    const dirs = fixture(1200, 'bytes')
    expect((await gate(dirs, true)).code).toBe(1)
    const path = fileIn(dirs.raisesDir)
    const written = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    expect(written).toEqual({ by: 328, reason: '', repo: 'basalt-ui' })

    const unfilled = await gate(dirs, true)
    expect(unfilled.code).toBe(1)
    expect(unfilled.out).toContain('names no reason')
    expect(readdirSync(join(dirs.raisesDir, 'r'))).toEqual(['issue-1.json'])

    writeFileSync(path, JSON.stringify({ ...written, reason: 'a screen needs it' }))
    expect((await gate(dirs)).code).toBe(0)
  })

  test('--write keeps a file whose reason is filled, valid or not', async () => {
    const dirs = fixture(1200, 'bytes')
    await gate(dirs, true)
    const path = fileIn(dirs.raisesDir)
    const filled = JSON.stringify({ by: 328, reason: 'a screen needs it', repo: 'argo' })
    writeFileSync(path, filled)
    await gate(dirs, true)
    expect(readFileSync(path, 'utf8')).toBe(filled)
    expect(readdirSync(join(dirs.raisesDir, 'r'))).toContain('issue-1-2.json')
  })

  test('a count raise carries no headroom', async () => {
    const dirs = fixture(1003, 'count')
    await gate(dirs, true)
    expect(JSON.parse(readFileSync(fileIn(dirs.raisesDir), 'utf8'))).toMatchObject({ by: 3 })
  })

  test('every row labelled in gzip bytes is a byte row', async () => {
    const rows = []
    for (const file of areaFiles(join(import.meta.dir, 'areas')))
      rows.push(...((await import(file)) as AreaModule).rows)
    const inBytes = rows.filter((row) => row.label.includes('gzip B'))
    expect(inBytes.length).toBeGreaterThan(0)
    expect(inBytes.filter((row) => row.unit !== 'bytes').map((row) => row.id)).toEqual([])
  })
})
