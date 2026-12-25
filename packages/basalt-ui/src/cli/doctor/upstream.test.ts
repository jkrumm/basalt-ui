import { afterEach, describe, expect, it } from 'bun:test'
import { readFileSync, symlinkSync } from 'node:fs'
import { resolve } from 'node:path'

import { packageRoot } from '../project'
import { cleanupTrees, HEALTHY, makeTree } from './fixture.test'
import type { Patch } from './fixture.test'
import { buildContext, runChecks } from './index'
import { fixedMarkers, markersOf, releasedFixes } from './release-marks'

afterEach(cleanupTrees)

const CHANGELOG = [
  '# Changelog',
  '## [3.3.0](url) (2026-12-04)',
  '* Remote keys. <!-- upstream: 4757 -->',
  '## [3.1.0](url) (2026-12-03)',
  '* A wrapping title. <!-- upstream: 4586 -->',
  '* A part of it, again. <!-- upstream: 4757 4625 -->',
].join('\n')

const marker = (id: number) => ({ file: 'src/a.tsx', line: 3, id })

describe('releasedFixes and fixedMarkers', () => {
  it('names the first release an Issue appears in', () => {
    expect([...releasedFixes(CHANGELOG)]).toEqual([
      [4757, '3.1.0'],
      [4586, '3.1.0'],
      [4625, '3.1.0'],
    ])
  })

  it('is advice in the release that fixed it and a failure from the next one', () => {
    const fixes = releasedFixes(CHANGELOG)
    const line = 'fixed in 3.1.0: drop the waiver at src/a.tsx:3 (upstream:4586)'
    expect(fixedMarkers([marker(4586)], fixes, '3.1.0')).toEqual({ past: [], current: [line] })
    expect(fixedMarkers([marker(4586)], fixes, '3.1.1')).toEqual({ past: [line], current: [] })
    expect(fixedMarkers([marker(4586), marker(1)], fixes, '3.0.0')).toEqual({
      past: [],
      current: [],
    })
  })

  it('reads a mark in a comment or a Markdown line, never in a string', () => {
    const code = "const proxy = 'upstream:8080'\n/** The axe filter; upstream:4625 */\n"
    expect(markersOf('e2e/a.ts', code)).toEqual([{ file: 'e2e/a.ts', line: 2, id: 4625 }])
    expect(markersOf('DESIGN.md', '- own title -- upstream:4586')).toHaveLength(1)
  })

  it('reads a mark on any line of a block or HTML comment, never after a URL scheme', () => {
    const text = [
      '/* the title wraps here;',
      '   upstream:4586 */',
      "const door = 'http://upstream:8080'",
      '<!--',
      'upstream:4625',
      '-->',
    ].join('\n')
    expect(markersOf('a.astro', text)).toEqual([
      { file: 'a.astro', line: 2, id: 4586 },
      { file: 'a.astro', line: 5, id: 4625 },
    ])
  })

  it('reads the ids of a mark whatever separates them', () => {
    const fixes = releasedFixes('## [3.1.0](url)\n* A. <!-- upstream: #4586, issue_4625 -->')
    expect([...fixes.keys()]).toEqual([4586, 4625])
  })

  it("holds the shipped changelog's marks for the gaps apps waived", () => {
    const outcome = markersOf('a.ts', '// upstream:4586 upstream:4625 upstream:4659')
    const fixes = releasedFixes(readFileSync(resolve(packageRoot(), 'CHANGELOG.md'), 'utf8'))
    expect(outcome.map((m) => fixes.get(m.id))).toEqual(['3.1.0', '3.1.0', '3.1.0'])
    expect([4446, 4708, 4757].map((id) => fixes.get(id))).toEqual(['3.1.0', '3.2.0', '3.3.0'])
  })
})

/** Check 15 alone over an app tree patched with `files`. */
async function check(files: Patch, prepare: (dir: string) => void = () => {}) {
  const dir = makeTree('app', files)
  prepare(dir)
  const [result] = await runChecks(buildContext(dir, HEALTHY), [15])
  return result
}

const OXLINT = resolve(packageRoot(), '../../node_modules/.bin/oxlint')

describe('doctor check 15', () => {
  it('names a waiver whose Issue an older release fixed, and the release', async () => {
    const result = await check({
      'e2e/a.e2e.ts': '// the palette is a dialog without a name; upstream:4625\n',
    })
    expect(result?.status).toBe('fail')
    expect(result?.detail).toContain(
      'fixed in 3.1.0: drop the waiver at e2e/a.e2e.ts:1 (upstream:4625)',
    )
  })

  it('names a comment using the factory Issue reference', async () => {
    const result = await check({
      'src/main.tsx': '// RowList has no active row (upstream:issue_4625)\nexport const page = 1\n',
    })
    expect(result?.status).toBe('fail')
    expect(result?.detail).toContain(
      'fixed in 3.1.0: drop the waiver at src/main.tsx:1 (upstream:4625)',
    )
  })

  it('names a stale waiver that also lacks its Issue id', async () => {
    const result = await check(
      {
        '.oxlintrc.basalt.json': JSON.stringify({ rules: { 'no-console': 'error' } }),
        '.oxlintrc.json': JSON.stringify({ extends: ['./.oxlintrc.basalt.json'] }),
        'src/main.tsx':
          '// oxlint-disable-next-line no-console -- filed upstream\nexport const page = 1\n',
      },
      (dir) => symlinkSync(OXLINT, resolve(dir, 'node_modules/.bin/oxlint')),
    )
    expect(result?.detail).toContain('stale: the waiver at src/main.tsx:1 suppresses nothing')
  })

  it('passes an Issue no release names', async () => {
    const result = await check({ 'src/main.tsx': '// upstream:999999\nexport const page = 1\n' })
    expect(result?.status).toBe('pass')
  })

  it('names a waiver that suppresses nothing as stale', async () => {
    const result = await check(
      {
        '.oxlintrc.basalt.json': JSON.stringify({ rules: { 'no-console': 'error' } }),
        '.oxlintrc.json': JSON.stringify({ extends: ['./.oxlintrc.basalt.json'] }),
        'src/main.tsx':
          '// oxlint-disable-next-line no-console -- the boot line\nexport const page = 1\n',
      },
      (dir) => symlinkSync(OXLINT, resolve(dir, 'node_modules/.bin/oxlint')),
    )
    expect(result?.detail).toContain('stale: the waiver at src/main.tsx:1 suppresses nothing')
    expect(result?.status).toBe('fail')
  })
})
