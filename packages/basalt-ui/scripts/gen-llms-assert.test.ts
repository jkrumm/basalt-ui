import { describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { missingSubpaths, versionProblems } from './gen-llms-assert.mjs'

const SCRIPT = join(import.meta.dir, 'gen-llms-assert.mjs')

// The pack gate runs both functions on the packed llms.txt; these cases pin what they refuse.
const exportsMap = { '.': {}, './charts': {}, './core/a': {}, './core/b': {}, './internal': null }
const TEXT = [
  '# basalt-ui v1.2.3',
  'Version: 1.2.3',
  '## basalt-ui',
  '## basalt-ui/charts',
  '## basalt-ui/core/*',
  '',
].join('\n')

describe('gen-llms tarball assertion', () => {
  test('a file naming every export and the version passes', () => {
    expect(missingSubpaths(TEXT, exportsMap)).toEqual([])
    expect(versionProblems(TEXT, '1.2.3')).toEqual([])
  })

  test('a file that lacks a subpath names it', () => {
    const seeded = TEXT.replace('## basalt-ui/charts\n', '## basalt-ui/chartz\n')
    expect(missingSubpaths(seeded, exportsMap)).toEqual(['## basalt-ui/charts'])
  })

  test('a stale llms.txt names each version it states', () => {
    expect(versionProblems(TEXT, '1.2.4')).toEqual([
      'llms.txt states 1.2.3, the package is 1.2.4',
      'llms.txt states 1.2.3, the package is 1.2.4',
    ])
  })

  test('a file with no version line states none', () => {
    expect(versionProblems('## basalt-ui\n', '1.2.3')).toEqual([
      'llms.txt states no version (the package is 1.2.3)',
    ])
  })

  test('the CLI exits 1, naming what is missing and stale', () => {
    const dir = mkdtempSync(join(tmpdir(), 'llms-assert-'))
    const llms = join(dir, 'llms.txt')
    const pkg = join(dir, 'package.json')
    writeFileSync(llms, TEXT)
    writeFileSync(pkg, JSON.stringify({ version: '1.2.4', exports: { './table': {} } }))
    const run = Bun.spawnSync(['node', SCRIPT, llms, pkg])
    rmSync(dir, { recursive: true, force: true })
    expect(run.exitCode).toBe(1)
    expect(run.stderr.toString()).toContain('missing: ## basalt-ui/table')
    expect(run.stderr.toString()).toContain('stale llms.txt: llms.txt states 1.2.3')
  })
})
