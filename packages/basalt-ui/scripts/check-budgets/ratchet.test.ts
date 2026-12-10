/**
 * The budget ratchet and area discovery: a ceiling goes down freely and up only with a named raise
 * row, and a lane adds its own area file with `index.ts` and `ratchet.ts` unedited.
 */
import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { areaFiles, runBudgets } from './index'
import { effectiveCeiling, gitBaseRaises, readRaiseFiles } from './raises'
import type { RaiseFiles } from './raises'
import { ratchetViolations } from './ratchet'

const REAL_AREAS = join(import.meta.dir, 'areas')

// The discovery copy runs a full budget pass over a one-row area; the real-areas test loads every file.
setDefaultTimeout(180_000)

/** A self-contained area file: one row `r` at `ceiling`. */
const fixtureArea = (ceiling: number) =>
  `export const rows = [{ id: 'r', order: 1, label: 'r', ceiling: ${ceiling}, measure: () => 1 }]\n`

/** A raise file's text. */
const raiseFile = ({ by = 20, consumer = 'a screen', repo = 'rollhook' } = {}) =>
  JSON.stringify({ by, consumer, repo })

describe('ratchet', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'check-budgets-ratchet-'))
  afterAll(() => rmSync(scratch, { recursive: true, force: true }))

  /** Raise files as a directory of `<id>/<name>.json` texts. */
  type Files = Record<string, Record<string, string>>
  const toMap = (files: Files): RaiseFiles =>
    new Map(Object.entries(files).map(([id, named]) => [id, new Map(Object.entries(named))]))

  /**
   * Write `current` as an area file with its raise files and ratchet it against `base` (`null` = no
   * base file) and its base raise files. Each file gets a fresh directory: Bun caches a directory's
   * listing, so a file added to one that was already imported from is not found.
   */
  async function ratchet(
    current: { ceiling: number; raises?: Files },
    base: { ceiling: number; raises?: Files } | null,
  ) {
    const dir = mkdtempSync(join(scratch, 'f-'))
    const file = join(dir, 'fix.ts')
    writeFileSync(file, fixtureArea(current.ceiling))
    const raisesDir = join(dir, 'raises')
    for (const [id, named] of Object.entries(current.raises ?? {})) {
      mkdirSync(join(raisesDir, id), { recursive: true })
      for (const [name, text] of Object.entries(named))
        writeFileSync(join(raisesDir, id, name), text)
    }
    return ratchetViolations({
      files: [file],
      readBase: () => (base === null ? null : fixtureArea(base.ceiling)),
      raisesDir,
      readBaseRaises: () => toMap(base?.raises ?? {}),
    })
  }

  test('a raised ceiling with no raise file fails', async () => {
    const [violation, ...rest] = await ratchet({ ceiling: 120 }, { ceiling: 100 })
    expect(rest).toEqual([])
    expect(violation).toContain('ceiling 100 → 120')
    expect(violation).toContain('no new raise file')
  })

  test('a raise file for the whole rise, naming a repo other than argo, passes', async () => {
    const raises = { r: { 'issue-1.json': raiseFile({ by: 20 }) } }
    expect(await ratchet({ ceiling: 100, raises }, { ceiling: 100 })).toEqual([])
  })

  test('a raise file does not cover a rise of the literal', async () => {
    const raises = { r: { 'issue-1.json': raiseFile({ by: 20 }) } }
    const [violation] = await ratchet({ ceiling: 150, raises }, { ceiling: 100 })
    expect(violation).toContain('ceiling 100 → 170')
    expect(violation).toContain('add 20, not 70')
  })

  test('a raise file already on the base does not cover a second raise', async () => {
    const raises = { r: { 'issue-1.json': raiseFile({ by: 20 }) } }
    const [violation] = await ratchet(
      { ceiling: 100, raises: { r: { 'issue-1.json': raiseFile({ by: 50 }) } } },
      { ceiling: 100, raises },
    )
    expect(violation).toContain('ceiling 120 → 150')
  })

  test('a new file beside a base file raises by its own amount', async () => {
    const base = { r: { 'issue-1.json': raiseFile({ by: 20 }) } }
    const raises = { r: { ...base.r, 'issue-2.json': raiseFile({ by: 5 }) } }
    expect(await ratchet({ ceiling: 100, raises }, { ceiling: 100, raises: base })).toEqual([])
  })

  test('a raise naming argo and its plan row passes without another repo', async () => {
    const text = JSON.stringify({
      by: 20,
      consumer: 'a screen',
      repo: 'argo',
      row: 'argo:roof-bui-freshness',
    })
    const raises = { r: { 'a.json': text } }
    expect(await ratchet({ ceiling: 100, raises }, { ceiling: 100 })).toEqual([])
  })

  test('a raise naming argo with no plan row fails, in any casing', async () => {
    for (const repo of ['argo', ' Argo ']) {
      for (const row of [undefined, '', 'roof-bui-freshness', 'argo:']) {
        const text = JSON.stringify({ by: 20, consumer: 'a screen', repo, row })
        const raises = { r: { 'a.json': text } }
        const violations = await ratchet({ ceiling: 120, raises }, { ceiling: 100 })
        expect(violations.some((v) => v.includes('names argo with no plan row'))).toBe(true)
        expect(violations.some((v) => v.includes('ceiling 100 → 120'))).toBe(true)
      }
    }
  })

  test('a file without a repo, a consumer or a positive integer by fails and covers nothing', async () => {
    const cases = {
      'no-repo.json': [raiseFile({ repo: '' }), 'names no repo'],
      'no-consumer.json': [raiseFile({ consumer: ' ' }), 'names no consumer'],
      'zero.json': [raiseFile({ by: 0 }), 'positive integer'],
      'half.json': [raiseFile({ by: 1.5 }), 'positive integer'],
      'junk.json': ['{', 'not JSON'],
    } as const
    for (const [name, [text, problem]] of Object.entries(cases)) {
      const violations = await ratchet(
        { ceiling: 120, raises: { r: { [name]: text } } },
        { ceiling: 100 },
      )
      expect(violations.some((v) => v.includes(problem))).toBe(true)
      expect(violations.some((v) => v.includes('ceiling 100 → 120'))).toBe(true)
    }
  })

  test('a raise file under an id no row has fails', async () => {
    const raises = { ghost: { 'a.json': raiseFile() } }
    expect(await ratchet({ ceiling: 100, raises }, { ceiling: 100 })).toEqual([
      'raises/ghost: no row has this id',
    ])
  })

  test('a lowered or unchanged ceiling passes', async () => {
    expect(await ratchet({ ceiling: 80 }, { ceiling: 100 })).toEqual([])
    expect(await ratchet({ ceiling: 100 }, { ceiling: 100 })).toEqual([])
  })

  test('no base file passes', async () => {
    expect(await ratchet({ ceiling: 999 }, null)).toEqual([])
  })

  test('a row new to an existing area passes', async () => {
    const dir = mkdtempSync(join(scratch, 'new-'))
    const file = join(dir, 'fix.ts')
    const extra = "rows.push({ id: 'n', order: 2, label: 'n', ceiling: 5000, measure: () => 1 })\n"
    writeFileSync(file, fixtureArea(100) + extra)
    expect(
      await ratchetViolations({ files: [file], readBase: () => fixtureArea(100), raisesDir: dir }),
    ).toEqual([])
  })

  test('a row moved to another area file keeps its base ceiling', async () => {
    const dir = mkdtempSync(join(scratch, 'move-'))
    const from = join(dir, 'old.ts')
    const to = join(dir, 'new.ts')
    writeFileSync(from, 'export const rows = []\n')
    writeFileSync(to, fixtureArea(120))
    const readBase = (file: string) => (file === from ? fixtureArea(100) : null)
    const [violation, ...rest] = await ratchetViolations({
      files: [from, to],
      readBase,
      raisesDir: join(dir, 'raises'),
      readBaseRaises: () => new Map(),
    })
    expect(rest).toEqual([])
    expect(violation).toContain('new/r: ceiling 100 → 120')
  })

  test('the real area files and raise files load as their own base, imports resolved', async () => {
    const files = areaFiles(REAL_AREAS)
    expect(files.length).toBeGreaterThan(0)
    const readBase = (file: string) => readFileSync(file, 'utf8')
    expect(await ratchetViolations({ files, readBase, readBaseRaises: readRaiseFiles })).toEqual([])
  })

  test('two branches that each raise one row merge without a conflict, and the merge ratchets clean', async () => {
    const repo = mkdtempSync(join(scratch, 'git-'))
    const git = (...args: string[]) => {
      const run = Bun.spawnSync(
        ['git', '-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
        {
          stderr: 'pipe',
        },
      )
      expect(run.exitCode, run.stderr.toString() + run.stdout.toString()).toBe(0)
    }
    const area = join(repo, 'areas/fix.ts')
    mkdirSync(join(repo, 'areas'))
    writeFileSync(area, fixtureArea(100))
    git('init', '-q', '-b', 'master')
    git('add', '.')
    git('commit', '-q', '-m', 'base')
    for (const [branch, by] of [
      ['a', 7],
      ['b', 11],
    ] as const) {
      git('checkout', '-q', '-b', branch, 'master')
      mkdirSync(join(repo, 'raises/r'), { recursive: true })
      writeFileSync(join(repo, `raises/r/${branch}.json`), raiseFile({ by }))
      git('add', '.')
      git('commit', '-q', '-m', branch)
    }
    git('checkout', '-q', 'a')
    git('merge', '-q', '--no-edit', 'b')

    const baseRaises = new Map<string, Map<string, string>>()
    expect(
      await ratchetViolations({
        files: [area],
        readBase: () => fixtureArea(100),
        raisesDir: join(repo, 'raises'),
        readBaseRaises: () => baseRaises,
      }),
    ).toEqual([])
    expect(effectiveCeiling(100, readRaiseFiles(join(repo, 'raises')).get('r'))).toBe(118)

    // The base read: branch b's tree holds its own file and not a's, whatever the checkout.
    const onB = gitBaseRaises(join(repo, 'raises'), { root: repo, ref: 'b' })
    expect([...(onB.get('r')?.keys() ?? [])]).toEqual(['b.json'])
  })
})

describe('area discovery', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'check-budgets-areas-'))
  afterAll(() => rmSync(scratch, { recursive: true, force: true }))

  test('areas/zz-fixture.ts in a copy is picked up with index.ts and ratchet.ts unedited', async () => {
    const src = import.meta.dir
    mkdirSync(join(scratch, 'areas'))
    for (const name of ['index.ts', 'ratchet.ts', 'raises.ts', 'lib.ts']) {
      copyFileSync(join(src, name), join(scratch, name))
    }
    writeFileSync(join(scratch, 'areas/zz-fixture.ts'), fixtureArea(7))

    const copy = (await import(pathToFileURL(join(scratch, 'index.ts')).href)) as {
      runBudgets: typeof runBudgets
    }
    const lines: string[] = []
    const code = await copy.runBudgets({ reportOnly: false, log: (l) => lines.push(l) })

    expect(code).toBe(0)
    expect(lines[0]).toStartWith('✓ r')
    expect(lines.at(-1)).toContain('all 1 budgets within ceiling')
  })

  test('rows print in `order` across areas; a repeated id is refused', async () => {
    const dir = mkdtempSync(join(scratch, 'order-'))
    const row = (id: string, order: number) =>
      `{ id: '${id}', order: ${order}, label: '${id}', ceiling: 1, measure: () => 1 }`
    writeFileSync(join(dir, 'a.ts'), `export const rows = [${row('late', 20)}]\n`)
    writeFileSync(join(dir, 'b.ts'), `export const rows = [${row('early', 10)}]\n`)
    const run = (lines: string[]) =>
      runBudgets({
        reportOnly: true,
        areasDir: dir,
        readBase: () => null,
        log: (l) => lines.push(l),
      })

    const lines: string[] = []
    await run(lines)
    expect(lines.slice(0, 2).map((l) => l.slice(2).trim().split(/\s+/)[0])).toEqual([
      'early',
      'late',
    ])

    writeFileSync(join(dir, 'c.ts'), `export const rows = [${row('early', 30)}]\n`)
    await expect(run([])).rejects.toThrow('defined twice')
  })

  test('a directory with no area files fails instead of passing empty', async () => {
    const dir = mkdtempSync(join(scratch, 'empty-'))
    const run = runBudgets({
      reportOnly: false,
      areasDir: dir,
      readBase: () => null,
      log: () => {},
    })
    await expect(run).rejects.toThrow('no area files')
  })
})
