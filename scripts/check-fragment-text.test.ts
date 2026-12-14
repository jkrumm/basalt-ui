import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { findings } from './check-fragment-text.ts'

const GATE = resolve(import.meta.dir, 'check-fragment-text.ts')

describe('findings', () => {
  test('plain sentences pass: a backticked subpath, app files, the migrate and MIGRATING lines', () => {
    for (const body of [
      'Tree: the `active` row holds the Tab stop until a row is focused.',
      '`basalt-ui/core/slug` exports `headingSlug` from a React-free subpath.',
      'The vite plugin reads `tsconfig.json` and `vite.config.ts` of the app.',
      'The `Chip` export is gone, see [MIGRATING.md](MIGRATING.md#3300).',
      'The accent is #0077bd, a defaced 1048576 byte file is 1 MiB.',
    ]) {
      expect(findings('Changed', body)).toEqual([])
    }
    expect(
      findings(
        'Breaking',
        'Run `basalt-ui migrate --from 3.29.0 --profile app` after the upgrade.',
      ),
    ).toEqual([])
  })

  test.each([
    ['empty', 'Changed', '  ', 'the body is empty'],
    ['multi-line', 'Changed', 'One line.\nAnother.', 'line break'],
    ['too long', 'Changed', 'a '.repeat(151), 'over 300'],
    ['commit prefix', 'Fixed', 'fix: Enter opens a folder.', 'commit prefix'],
    ['capitalised prefix', 'Fixed', 'Fix: Enter opens a folder.', 'commit prefix'],
    ['scoped prefix', 'Added', 'feat(tree) Enter opens a folder.', 'commit prefix'],
    ['repo directory', 'Fixed', 'The key handler in `src/ui/tree` answers Enter.', 'repo path'],
    ['source file', 'Fixed', 'The tree.tsx key handler answers Enter.', 'repo path'],
    ['Issue number', 'Fixed', 'Enter opens a folder (#7077).', 'names an Issue'],
    ['Issue word', 'Fixed', 'Enter opens a folder, see Issue 7077.', 'names an Issue'],
    ['hash', 'Fixed', 'Enter works again since 9a78fa8bc.', 'commit hash'],
    ['Breaking', 'Breaking', 'The astro peer floor is now 7.5.0.', 'migrate --from'],
  ])('%s is a finding', (_name, kind, body, rule) => {
    const found = findings(kind, body)
    expect(found).toHaveLength(1)
    expect(found[0]).toContain(rule)
  })
})

describe('the gate', () => {
  const run = (body: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'fragment-text-'))
    writeFileSync(join(dir, 'Fixed-1.yaml'), `kind: Fixed\nbody: '${body}'\n`)
    writeFileSync(join(dir, 'lead.md'), '# fix: not a fragment\n')
    return spawnSync('bun', [GATE, dir], { encoding: 'utf8' })
  }

  test('exits 0 on a plain sentence', () => {
    expect(run('Enter opens a folder.').status).toBe(0)
  })

  test('exits 1 and names the file and every rule', () => {
    const { status, stderr } = run('fix(tree): src/ui/tree.tsx handles Enter (#7077)')
    expect(status).toBe(1)
    for (const rule of ['commit prefix', 'repo path', 'names an Issue']) {
      expect(stderr).toMatch(new RegExp(`Fixed-1\\.yaml: .*${rule}`))
    }
  })
})
