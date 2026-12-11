import { afterAll, describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const SCRIPT = join(import.meta.dirname, 'fix-esm-extensions.mjs')
const root = mkdtempSync(join(tmpdir(), 'fix-esm-'))

afterAll(() => rmSync(root, { recursive: true, force: true }))

function fix(name: string, files: Record<string, string>) {
  const dist = join(root, name)
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dist, path)), { recursive: true })
    writeFileSync(join(dist, path), text)
  }
  const run = spawnSync('bun', [SCRIPT, dist], { encoding: 'utf8' })
  return {
    status: run.status,
    stderr: run.stderr,
    read: (p: string) => readFileSync(join(dist, p), 'utf8'),
  }
}

describe('the dist specifier fix', () => {
  test('a file and a folder get their full specifier', () => {
    const run = fix('ok', {
      'index.d.ts': "export * from './page'\n",
      'page/index.d.ts': "export declare const a: import('./a').A\n",
      'page/a.d.ts': 'export type A = 1\n',
    })
    expect(run.status).toBe(0)
    expect(run.read('index.d.ts')).toContain("'./page/index.js'")
    expect(run.read('page/index.d.ts')).toContain("'./a.js'")
  })

  for (const spec of ['.', '..', './gone']) {
    test(`an inferred import("${spec}") that is not rewritable fails with the file named`, () => {
      const run = fix(`bad-${spec.length}`, {
        'index.d.ts': 'export type A = 1\n',
        'page/index.d.ts': 'export type B = 1\n',
        'page/probe.d.ts': `export declare const probe: import("${spec}").A\n`,
      })
      expect(run.status).toBe(1)
      expect(run.stderr).toContain(`page/probe.d.ts: ${spec}`)
      expect(run.stderr.includes('names no file under Node ESM')).toBe(spec !== './gone')
    })
  }
})
