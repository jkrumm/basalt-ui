import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateLlmsTxt } from './gen-llms'
import { missingSubpaths, versionProblems } from './gen-llms-assert.mjs'

const SCRIPT = join(import.meta.dir, 'gen-llms-assert.mjs')
const pkgPath = join(import.meta.dir, '..', 'package.json')
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
  exports: Record<string, unknown>
  version: string
}
const exportsMap = pkg.exports

describe('gen-llms tarball assertion', () => {
  test('the generated file names every package.json export', () => {
    expect(missingSubpaths(generateLlmsTxt(), exportsMap)).toEqual([])
  }, 30_000)

  test('a seeded file that lacks a subpath fails, naming it', () => {
    const seeded = generateLlmsTxt().replace('## basalt-ui/charts\n', '## basalt-ui/chartz\n')
    expect(missingSubpaths(seeded, exportsMap)).toEqual(['## basalt-ui/charts'])

    const llms = join(mkdtempSync(join(tmpdir(), 'llms-assert-')), 'llms.txt')
    writeFileSync(llms, seeded, 'utf8')
    const run = Bun.spawnSync(['node', SCRIPT, llms, pkgPath])
    expect(run.exitCode).toBe(1)
    expect(run.stderr.toString()).toContain('missing: ## basalt-ui/charts')
  }, 30_000)

  test('the generated file states the package version', () => {
    expect(versionProblems(generateLlmsTxt(), pkg.version)).toEqual([])
  }, 30_000)

  test('a stale llms.txt fails, naming the version it states', () => {
    const seeded = generateLlmsTxt().replace(`Version: ${pkg.version}`, 'Version: 0.0.1')
    expect(versionProblems(seeded, pkg.version)).toEqual([
      `llms.txt states 0.0.1, the package is ${pkg.version}`,
    ])

    const llms = join(mkdtempSync(join(tmpdir(), 'llms-assert-')), 'llms.txt')
    writeFileSync(llms, seeded, 'utf8')
    const run = Bun.spawnSync(['node', SCRIPT, llms, pkgPath])
    expect(run.exitCode).toBe(1)
    expect(run.stderr.toString()).toContain('stale llms.txt: llms.txt states 0.0.1')
  }, 30_000)

  test('a file with no version line states none', () => {
    const bare = generateLlmsTxt().replace(/^(# basalt-ui v.*|Version: .*)\n/gm, '')
    expect(versionProblems(bare, pkg.version)).toEqual([
      `llms.txt states no version (the package is ${pkg.version})`,
    ])
  }, 30_000)
})
