/**
 * The record against a healthy synced install (the doctor tree): a new waiver or seam use fails
 * `sync --check` and `doctor` until the record is written, and one that went away does too.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { cleanupTrees, commitTree, makeTree, quiet, runCheck } from '../doctor/fixture.test'
import { packageRoot } from '../project'
import { sync } from '../sync'
import { loadProject, rootFiles } from './engine'
import { RECORD_PATH, recordDrift, writeRecord } from './record'
import { countSource } from './stats'

afterEach(cleanupTrees)

const WAIVER =
  '// oxlint-disable-next-line basalt/color-literal -- the print hex\nexport const a = 1\n'
const SEAM = "const c = col<Row>()\nexport const own = c.cell('a', {})\n"

function tree(): string {
  const dir = makeTree('app')
  symlinkSync(
    resolve(packageRoot(), '../../node_modules/.bin/oxlint'),
    resolve(dir, 'node_modules/.bin/oxlint'),
  )
  // The doctor tree stubs the hook and the preset; `--check` here is about the record alone.
  quiet(() => sync({ pkgRoot: packageRoot(), force: true }, dir))
  return dir
}

function check(dir: string): { code: number; log: string } {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
  try {
    return { code: sync({ pkgRoot: packageRoot(), check: true }, dir), log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

function record(dir: string): void {
  const project = loadProject(dir)
  if ('error' in project) throw new Error(project.error)
  quiet(() => writeRecord(dir, countSource(project, rootFiles(project))))
}

describe('the record', () => {
  it('needs no file while there is neither a waiver nor a seam', () => {
    expect(check(tree()).code).toBe(0)
  })

  it.each([
    ['waiver', WAIVER, 'waiver basalt/color-literal src/new.tsx -- the print hex'],
    ['seam use', SEAM, 'seam cell src/new.tsx'],
  ])('sync --check fails on a new %s until the record holds it', (_, source, line) => {
    const dir = tree()
    writeFileSync(join(dir, 'src/new.tsx'), source)
    const missing = check(dir)
    expect(missing.code).toBe(1)
    expect(missing.log).toContain(`${RECORD_PATH} is missing`)
    expect(missing.log).toContain(`+ ${line}`)
    expect(missing.log).toContain('basalt-ui lint --stats')
    record(dir)
    expect(readFileSync(join(dir, RECORD_PATH), 'utf8')).toContain(`\n${line}\n`)
    expect(check(dir).code).toBe(0)
    unlinkSync(join(dir, 'src/new.tsx'))
    const gone = check(dir)
    expect(gone.code).toBe(1)
    expect(gone.log).toContain(`- ${line}`)
  })

  it('counts a second use of one kind in one file as a second line', () => {
    const dir = tree()
    writeFileSync(join(dir, 'src/new.tsx'), SEAM)
    record(dir)
    writeFileSync(join(dir, 'src/new.tsx'), `${SEAM}export const two = c.cell('b', {})\n`)
    expect(check(dir).log).toContain(`${RECORD_PATH} is stale`)
  })

  it('does not move when lines move', () => {
    const dir = tree()
    writeFileSync(join(dir, 'src/new.tsx'), `${WAIVER}${SEAM}`)
    record(dir)
    writeFileSync(join(dir, 'src/new.tsx'), `\n\n${SEAM}\n${WAIVER}`)
    expect(check(dir).code).toBe(0)
  })

  it('doctor check 11 fails on a stale record and names the command', async () => {
    const dir = tree()
    commitTree(dir)
    writeFileSync(join(dir, 'src/new.tsx'), SEAM)
    const result = await runCheck(dir, 11)
    expect(result.status).toBe('fail')
    expect(result.detail).toContain(`${RECORD_PATH} is missing`)
    record(dir)
    expect((await runCheck(dir, 11)).status).toBe('pass')
  })

  it('reports drift for a hand-reordered file', () => {
    const dir = tree()
    writeFileSync(join(dir, RECORD_PATH), 'seam cell src/gone.tsx\n')
    expect(recordDrift(dir, { seams: [], waivers: [] })).toContain('- seam cell src/gone.tsx')
  })
})
