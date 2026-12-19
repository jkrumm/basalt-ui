import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { verdictLine, writeVerdict } from './verdict'
import type { RoundVerdict } from './verdict'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

const plan = (text: string): string => {
  const dir = mkdtempSync(join(tmpdir(), 'verdict-'))
  dirs.push(dir)
  const file = join(dir, 'overview.md')
  writeFileSync(file, text)
  return file
}
const round = (over: Partial<RoundVerdict> = {}): RoundVerdict => ({
  at: '2026-12-10T12:00:00.000Z',
  outName: 'shots-1',
  detect: { score: 87, counts: { P0: 0, P1: 1 } },
  reviewer: { score: 91, counts: { P1: 0 }, degraded: false },
  ...over,
})
const record = (file: string, over: Partial<RoundVerdict> = {}): string => {
  const r = round(over)
  writeVerdict(file, verdictLine(r), r.outName)
  return readFileSync(file, 'utf8')
}
const FIRST = '- 2026-12-10 shots-1: detect 87 (P0 0, P1 1); reviewer 91 (P1 0)'

describe('verdictLine', () => {
  test('detect and reviewer', () => {
    expect(verdictLine(round())).toBe(FIRST)
  })

  test('no reviewer result', () => {
    expect(verdictLine(round({ reviewer: undefined }))).toEndWith('; reviewer not run')
  })

  test('a findings-only reviewer result has no score', () => {
    const reviewer = { counts: { P1: 1 }, degraded: false }
    expect(verdictLine(round({ reviewer }))).toEndWith('; reviewer findings (P1 1)')
  })

  test('an inline pass is named', () => {
    const reviewer = { score: 70, counts: { P1: 3 }, degraded: true }
    expect(verdictLine(round({ reviewer }))).toEndWith('; reviewer inline 70 (P1 3)')
  })

  test('nothing measured', () => {
    const detect = { score: null, counts: { P0: 1, P1: 0 } }
    expect(verdictLine(round({ detect }))).toContain('detect none (P0 1, P1 0)')
  })
})

describe('writeVerdict', () => {
  test('creates the heading at the end, one blank line before it', () => {
    for (const text of ['# Overview\n', '# Overview', '# Overview\n\n'])
      expect(record(plan(text))).toBe(`# Overview\n\n## Shot rounds\n\n${FIRST}\n`)
  })

  test('appends at the end of the section and touches no other byte', () => {
    const head = `# Overview  \n\n## Shot rounds\n\n${FIRST}\n`
    const tail = '\n## Next\n\ttext\n\n\n'
    const second = '- 2026-12-11 shots-2: detect 87 (P0 0, P1 1); reviewer 91 (P1 0)'
    const file = plan(head + tail)
    expect(record(file, { at: '2026-12-11T09:00:00.000Z', outName: 'shots-2' })).toBe(
      `${head}${second}\n${tail}`,
    )
  })

  test('a second run of one out dir replaces its line, not that of a longer name', () => {
    const other = '- 2026-12-09 shots-10: detect 50 (P0 0, P1 5); reviewer not run'
    const file = plan(`## Shot rounds\n\n${other}\n`)
    record(file, { reviewer: undefined })
    expect(record(file, { at: '2026-12-10T18:00:00.000Z' })).toBe(
      `## Shot rounds\n\n${other}\n${FIRST}\n`,
    )
  })

  test('fills an empty section', () => {
    expect(record(plan('## Shot rounds\n'))).toBe(`## Shot rounds\n\n${FIRST}\n`)
    expect(record(plan('## Shot rounds\n\n## Next\n'))).toBe(
      `## Shot rounds\n\n${FIRST}\n\n## Next\n`,
    )
  })

  test('keeps CRLF line ends', () => {
    expect(record(plan('# Overview\r\n'))).toBe(
      `# Overview\r\n\r\n## Shot rounds\r\n\r\n${FIRST}\r\n`,
    )
  })

  test('a missing page plan is an error, and no file or directory is made', () => {
    const missing = join(plan(''), '..', 'docs', 'gone.md')
    expect(() => writeVerdict(missing, FIRST, 'shots-1')).toThrow()
    expect(existsSync(join(missing, '..'))).toBe(false)
  })
})
