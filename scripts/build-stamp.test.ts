import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { begin, commit, fresh } from './build-stamp'

let root = ''

function put(path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), content)
}

function build(): void {
  begin(root)
  put('packages/basalt-ui/dist/core/a.js', 'built')
  put('packages/basalt-ui/llms.txt', 'llms')
  commit(root)
}

const skips = (): boolean => fresh(root, {})

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'build-stamp-')))
  spawnSync('git', ['init', '-q'], { cwd: root })
  put('.gitignore', 'node_modules/\ndist/\nllms.txt\n')
  put('bun.lock', 'lock')
  put('packages/basalt-ui/src/core/a.ts', 'export const a = 1')
  put('apps/playground/src/page.tsx', 'page')
  build()
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('build stamp', () => {
  test('the same content skips, whatever its times', () => {
    expect(skips()).toBe(true)
    utimesSync(join(root, 'packages/basalt-ui/src/core/a.ts'), new Date(0), new Date(0))
    expect(skips()).toBe(true)
  })

  test.each([
    'packages/basalt-ui/src/core/a.ts',
    'packages/basalt-ui/src/core/new.ts',
    'apps/playground/src/page.tsx',
    // release-migrating --check-header, a gate of gen-check, reads it
    'packages/basalt-ui/MIGRATING.md',
    'bun.lock',
  ])('a source edit builds: %s', (path) => {
    put(path, 'edited')
    expect(skips()).toBe(false)
  })

  test('a deleted source builds', () => {
    rmSync(join(root, 'apps/playground/src/page.tsx'))
    expect(skips()).toBe(false)
  })

  test.each([
    'packages/basalt-ui/tests/a.test.ts',
    'packages/basalt-ui/src/core/a.test.ts',
    'packages/basalt-ui/.changes/unreleased/x.yaml',
    'packages/basalt-ui/scripts/check-budgets/raises/x.ts',
    'docs/validation.md',
  ])('a path the build never opens skips: %s', (path) => {
    put(path, 'edited')
    expect(skips()).toBe(true)
  })

  test.each([
    ['edited', () => put('packages/basalt-ui/dist/core/a.js', 'changed')],
    ['added to', () => put('packages/basalt-ui/dist/core/b.js', 'stale')],
    ['deleted', () => rmSync(join(root, 'packages/basalt-ui/dist'), { recursive: true })],
    ['without llms.txt', () => rmSync(join(root, 'packages/basalt-ui/llms.txt'))],
  ] as const)('a dist that was %s builds', (_, change) => {
    change()
    expect(skips()).toBe(false)
  })

  test('CI builds', () => {
    expect(fresh(root, { CI: 'true' })).toBe(false)
  })

  test('a build that never finished builds again', () => {
    begin(root)
    expect(skips()).toBe(false)
  })

  test('an input edited while the build ran builds again', () => {
    begin(root)
    put('packages/basalt-ui/src/core/a.ts', 'mid-build')
    commit(root)
    expect(skips()).toBe(false)
  })
})
