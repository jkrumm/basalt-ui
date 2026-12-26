/**
 * The bundle cache's proofs (`build-cache.ts`): each input a record must notice, a warm hit, a build that changes its own
 * input, a record that cannot be read, two processes writing one entry, pruning, and the switches that build everything.
 * Each test builds in a tree of its own under the temp folder, passed to `cached` as its roots: a folder another process
 * writes into while a build runs is never recorded, and this checkout's root and package folder are shared.
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'

import { cacheRoot, cached, inRoot, pruneCache, SCRIPTS, stats, toolchainKey } from './build-cache'
import type { Roots } from './build-cache'
import { REPO_ROOT } from './lib'
import { bundleApp } from './provider-v3'
import type { AppBundle } from './provider-v3'
import { bundleSource } from './ui-bundle'

const SWITCHES = [
  'CI',
  'GITHUB_ACTIONS',
  'FACTORY_STEP_CORES',
  'BASALT_NO_CACHE',
  'BASALT_CACHE_DIR',
] as const
const ENTRY = 'build-cache-test-entry'
const ENTRY_DIR = 'b'.repeat(64)
const DAY_MS = 24 * 60 * 60 * 1000

let fixture = ''
let roots: Roots = { repo: '', real: '', pkg: '' }
let cacheDir = ''
let builds = 0
const saved = new Map<string, string | undefined>()

/** Write a fixture file, then wait out a clock tick: a build started later than this write cannot see it as a change. */
function put(rel: string, text: string): string {
  const path = join(fixture, rel)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
  Bun.sleepSync(25)
  return path
}

/** Every file under the cache root, as `<folder>/<name>`. */
function records(): string[] {
  return readdirSync(cacheDir, { recursive: true })
    .map(String)
    .filter((path) => statSync(join(cacheDir, path)).isFile())
}

/** One build of `graph`, counted; `onBuild` runs while it builds. */
function bundle(graph: readonly string[], onBuild?: () => void): Promise<AppBundle> {
  // A coarse file clock can stamp a write and the next probe in one tick: a gap keeps a build's start after the last write.
  Bun.sleepSync(25)
  const build = async () => {
    builds++
    onBuild?.()
    return { chunks: [{ fileName: 'entry.js', code: 'export {}', moduleIds: [] }], graph }
  }
  return cached(ENTRY, build, roots)
}

beforeEach(() => {
  for (const name of SWITCHES) {
    saved.set(name, process.env[name])
    delete process.env[name]
  }
  cacheDir = mkdtempSync(join(tmpdir(), 'budget-cache-'))
  process.env['BASALT_CACHE_DIR'] = cacheDir
  fixture = realpathSync(mkdtempSync(join(tmpdir(), 'budget-tree-')))
  roots = { repo: fixture, real: fixture, pkg: join(fixture, 'pkg') }
  // Made here, not by the first build: a folder created as a build starts counts as written while it ran.
  mkdirSync(join(fixture, 'node_modules', '.budget-cache'), { recursive: true })
  mkdirSync(roots.pkg)
  builds = 0
  stats.hit = 0
  stats.built = 0
})

afterEach(() => {
  for (const name of SWITCHES) {
    const value = saved.get(name)
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  rmSync(fixture, { recursive: true, force: true })
  rmSync(cacheDir, { recursive: true, force: true })
})

describe('bundle cache: what a record must notice', () => {
  test('a warm run with unchanged inputs is a hit', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    const first = await bundle([a])
    const second = await bundle([a])
    expect(builds).toBe(1)
    expect(stats.hit).toBe(1)
    expect(second).toEqual(first)
  })

  test('a rival created while the build runs is not recorded', async () => {
    const x = put('src/x.ts', 'export const x = 1')
    await bundle([x], () => writeFileSync(join(dirname(x), 'x.tsx'), 'export const x = 2'))
    expect(builds).toBe(1)
    await bundle([x])
    expect(builds).toBe(2)
    await bundle([x])
    expect(builds).toBe(2)
  })

  test('a changed listed file rebuilds', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a])
    put('src/a.ts', 'export const a = 2')
    await bundle([a])
    expect(builds).toBe(2)
  })

  test('a deleted listed file rebuilds', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a])
    rmSync(a)
    await bundle([a])
    expect(builds).toBe(2)
  })

  test('a new file beside a listed file takes over its import (x.tsx beside x.ts)', async () => {
    const x = put('src/x.ts', 'export const x = 1')
    await bundle([x])
    put('src/x.tsx', 'export const x = 2')
    await bundle([x])
    expect(builds).toBe(2)
  })

  test('a new file beside a listed folder index takes over its import (x.ts beside x/index.ts)', async () => {
    const index = put('src/x/index.ts', 'export const x = 1')
    await bundle([index])
    put('src/x.ts', 'export const x = 2')
    await bundle([index])
    expect(builds).toBe(2)
  })

  test('a changed dependency version rebuilds', async () => {
    put('node_modules/fake-dep/package.json', '{"name":"fake-dep","version":"1.0.0"}')
    const main = put('node_modules/fake-dep/index.js', 'export const v = 1')
    await bundle([main])
    put('node_modules/fake-dep/package.json', '{"name":"fake-dep","version":"1.0.1"}')
    await bundle([main])
    expect(builds).toBe(2)
  })

  test('the toolchain key follows a Vite config or a script it bundles', () => {
    const config = put('tools/vite.config.ts', 'export default { build: { minify: true } }')
    const before = toolchainKey([config])
    put('tools/vite.config.ts', 'export default { build: { minify: false } }')
    expect(toolchainKey([config])).not.toBe(before)
  })

  test('a build that rewrites an input with an old mtime is not recorded', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    const old = (Date.now() - 86_400_000) / 1000
    await bundle([a], () => {
      writeFileSync(a, 'export const a = 2')
      utimesSync(a, old, old)
    })
    await bundle([a])
    await bundle([a])
    expect(builds).toBe(2)
  })

  test('a build that read only virtual modules is not recorded', async () => {
    await bundle(['\0virtual:entry'])
    await bundle(['\0virtual:entry'])
    expect(builds).toBe(2)
  })

  test('a build that read a file outside the repo is not recorded', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    const outside = join(mkdtempSync(join(tmpdir(), 'outside-')), 'linked.ts')
    writeFileSync(outside, 'export const linked = 1')
    await bundle([a, outside])
    await bundle([a, outside])
    expect(builds).toBe(2)
  })

  test('a build whose text holds the root token is not recorded', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    const token = () =>
      cached(
        ENTRY,
        async () => {
          builds++
          return {
            chunks: [
              { fileName: 'entry.js', code: 'export const token = "@@repo-root@@"', moduleIds: [] },
            ],
            graph: [a],
          }
        },
        roots,
      )
    await token()
    await token()
    expect(builds).toBe(2)
  })

  test('a build that edits its own input is not recorded', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a], () => writeFileSync(a, 'export const a = 2'))
    expect(builds).toBe(1)
    await bundle([a])
    expect(builds).toBe(2)
    await bundle([a])
    expect(builds).toBe(2)
  })
})

describe('bundle cache: failures and writers', () => {
  test('a build that read nothing inside the repo is never stored', async () => {
    const outside = join(mkdtempSync(join(tmpdir(), 'outside-')), 'a.ts')
    writeFileSync(outside, 'export {}')
    await bundle([outside])
    await bundle([outside])
    expect(builds).toBe(2)
    expect(records()).toEqual([])
  })

  test('a graph id reached through a symlinked checkout maps back to the repo', () => {
    expect(inRoot('/real/checkout/src/a.ts', '/linked/checkout', '/real/checkout')).toBe(
      '/linked/checkout/src/a.ts',
    )
    expect(inRoot('/linked/checkout/src/a.ts', '/linked/checkout', '/real/checkout')).toBe(
      '/linked/checkout/src/a.ts',
    )
    expect(inRoot('/elsewhere/a.ts', '/linked/checkout', '/real/checkout')).toBeNull()
    expect(inRoot('/real/checkout-fork/src/a.ts', '/linked/checkout', '/real/checkout')).toBeNull()
  })

  test('an unwritable cache root costs a miss, never a failed build', async () => {
    const blocked = put('not-a-folder', 'a file where the root should be')
    process.env['BASALT_CACHE_DIR'] = blocked
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a])
    await bundle([a])
    expect(builds).toBe(2)
  })

  test('an entry folder that cannot be read costs a miss, not a failed build', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a])
    const folder = join(cacheDir, records()[0]!.split('/')[0]!)
    chmodSync(folder, 0o000)
    try {
      await bundle([a])
    } finally {
      chmodSync(folder, 0o755)
    }
    expect(builds).toBe(2)
  })

  // These two read this checkout, where another process may write while they build, so whether a record lands is not
  // asserted: only that each goes through the cache and reads nothing that would keep it out.
  test('bundleApp and bundleSource build through the cache, from inside the repo', async () => {
    const folder = mkdtempSync(join(REPO_ROOT, 'node_modules', '.budget-cache-'))
    try {
      const entry = join(folder, 'entry.ts')
      writeFileSync(entry, `export const probe = ${Math.random()}`)
      const built = [
        await bundleSource(`export const probe = ${Math.random()}`),
        await bundleApp(entry),
      ]
      expect(stats.built).toBe(2)
      for (const { graph } of built) {
        const files = graph.filter((id) => isAbsolute(id))
        expect(files.length).toBeGreaterThan(0)
        expect(files.filter((id) => inRoot(id) === null)).toEqual([])
      }
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })

  test('an unreadable record is a miss, not an error', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a])
    for (const name of records())
      if (name.endsWith('.zst')) writeFileSync(join(cacheDir, name), 'not zstd')
    await bundle([a])
    expect(builds).toBe(2)
  })

  test('two processes writing one entry leave readable records and a hit', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    const script = `const { cached } = await import(${JSON.stringify(join(import.meta.dir, 'build-cache.ts'))});
await cached(${JSON.stringify(ENTRY)}, async () => ({ chunks: [], graph: [${JSON.stringify(a)}] }), ${JSON.stringify(roots)});`
    const procs = [1, 2].map(() =>
      Bun.spawn([process.execPath, '-e', script], {
        env: process.env,
        stdout: 'pipe',
        stderr: 'pipe',
      }),
    )
    const codes = await Promise.all(procs.map((proc) => proc.exited))
    expect(codes).toEqual([0, 0])
    expect(records().every((name) => name.endsWith('.zst'))).toBe(true)
    await bundle([a])
    expect(builds).toBe(0)
  })
})

describe('bundle cache: pruning and switches', () => {
  test('a hit counts as use: a record read today is not pruned for its age at store', async () => {
    const a = put('src/a.ts', 'export const a = 1')
    await bundle([a])
    const [record] = records()
    const old = (Date.now() - 20 * DAY_MS) / 1000
    utimesSync(join(cacheDir, record!), old, old)
    await bundle([a])
    expect(builds).toBe(1)
    pruneCache(cacheDir)
    expect(records()).toEqual([record])
  })

  test('records unused past the age limit are pruned, fresh ones kept', () => {
    const folder = join(cacheDir, ENTRY_DIR)
    mkdirSync(folder, { recursive: true })
    const old = join(folder, 'old.zst')
    const fresh = join(folder, 'fresh.zst')
    writeFileSync(old, 'x')
    writeFileSync(fresh, 'x')
    const now = Date.now()
    utimesSync(old, (now - 20 * DAY_MS) / 1000, (now - 20 * DAY_MS) / 1000)
    pruneCache(cacheDir, { now })
    expect(records()).toEqual([`${ENTRY_DIR}/fresh.zst`])
  })

  test('pruning touches only records in entry folders, never other files of a shared root', () => {
    const now = Date.now()
    const old = (now - 20 * DAY_MS) / 1000
    const entry = join(cacheDir, 'a'.repeat(64))
    mkdirSync(entry, { recursive: true })
    const record = join(entry, 'old.zst')
    const notes = join(cacheDir, 'notes')
    mkdirSync(notes, { recursive: true })
    const keep = join(notes, 'old.txt')
    for (const path of [record, keep]) {
      writeFileSync(path, 'x')
      utimesSync(path, old, old)
    }
    const stray = join(cacheDir, 'notes', 'old.zst')
    writeFileSync(stray, 'x')
    utimesSync(stray, old, old)
    pruneCache(cacheDir, { now })
    expect(existsSync(record)).toBe(false)
    expect(existsSync(keep)).toBe(true)
    expect(existsSync(stray)).toBe(true)
  })

  test('the default toolchain names the two bundling scripts and this one', () => {
    expect([...SCRIPTS].toSorted()).toEqual(['build-cache.ts', 'provider-v3.ts', 'ui-bundle.ts'])
  })

  test('past the size cap, the least recently used go first', () => {
    const folder = join(cacheDir, ENTRY_DIR)
    mkdirSync(folder, { recursive: true })
    const now = Date.now()
    for (const [name, ageSeconds] of [
      ['oldest.zst', 3],
      ['middle.zst', 2],
      ['newest.zst', 1],
    ] as const) {
      const path = join(folder, name)
      writeFileSync(path, 'x'.repeat(100))
      utimesSync(path, now / 1000 - ageSeconds, now / 1000 - ageSeconds)
    }
    pruneCache(cacheDir, { now, maxBytes: 150 })
    expect(records()).toEqual([`${ENTRY_DIR}/newest.zst`])
  })

  test('CI and BASALT_NO_CACHE build everything and touch no cache', async () => {
    process.env['CI'] = 'true'
    expect(cacheRoot()).toBeNull()
    delete process.env['CI']
    process.env['BASALT_NO_CACHE'] = '1'
    expect(cacheRoot()).toBeNull()
    delete process.env['BASALT_NO_CACHE']
    const a = put('src/a.ts', 'export const a = 1')
    process.env['CI'] = 'true'
    await bundle([a])
    await bundle([a])
    expect(builds).toBe(2)
    expect(records()).toEqual([])
  })

  test('a step host keeps the records in its cache volume, a hosted runner with the same grant keeps none', () => {
    delete process.env['BASALT_CACHE_DIR']
    process.env['CI'] = 'true'
    process.env['FACTORY_STEP_CORES'] = '4'
    expect(cacheRoot(cacheDir)).toBe(join(cacheDir, 'basalt-ui/check-budgets/bundles'))
    expect(cacheRoot(join(cacheDir, 'absent'))).toBeNull()
    process.env['GITHUB_ACTIONS'] = 'true'
    expect(cacheRoot(cacheDir)).toBeNull()
  })

  test('the default root sits outside every git directory', () => {
    delete process.env['BASALT_CACHE_DIR']
    const root = cacheRoot() ?? ''
    expect(root).toMatch(/basalt-ui\/check-budgets\/bundles$/)
    expect(root).not.toContain('/.git')
  })
})
