/**
 * eject.e2e on the linewatch-shaped fixture (primitives-distribution section 13): eject `button`,
 * edit it, and the app type-checks, builds and renders on the server with the npm composite
 * `SaveBar` drawing the LOCAL button; `--undo` then restores the tree byte-for-byte.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

import {
  PKG_ROOT,
  cleanup,
  commitAll,
  makeConsumer,
  read,
  run,
  snapshot,
} from '../../../test/fixtures/eject/harness'
import { parseBudget } from '../budget'
import { parseManifest } from '../manifest'
import { ejectedSource, readSeed, seedDigest, seedNames } from '../merge/seed'

afterEach(cleanup)

const EDIT = 'data-local-edit="ejected"'
const manifestOf = (dir: string) => {
  const parsed = parseManifest(read(dir, '.basalt/manifest.json'))
  if ('error' in parsed) throw new Error(parsed.error)
  return parsed.manifest
}

describe('eject.e2e (linewatch)', () => {
  it('eject, edit: tsc, build and SSR pass and the npm composite renders the local file; --undo restores the tree', async () => {
    const fx = makeConsumer('linewatch', { git: true })
    const before = snapshot(fx.dir)

    const ejected = run(fx, ['button', '--reason', 'status bar needs a pill size'])
    expect(ejected.log).toContain('button -> src/components/ui/button.tsx')
    expect(ejected.code).toBe(0)

    const local = read(fx.dir, 'src/components/ui/button.tsx')
    expect(local.split('\n')[0]).toBe(
      '// basalt:ejected button@3.0.0-fixture status bar needs a pill size',
    )
    expect(local).toContain("from 'basalt-ui/core/cn'")
    expect(local).not.toContain('../core/cn')
    const guard = read(fx.dir, 'src/components/ui/button.guard.ts')
    expect(guard).toContain('export const requires')
    expect(guard).not.toContain('basalt:guard closed')
    expect(guard).not.toContain('closedVariant')
    const seed = readSeed(fx.pkg, 'button')
    const source = seed === null ? null : ejectedSource(seed.seed)
    expect(source !== null && 'text' in source ? source.text : null).toBe(
      read(fx.dir, '.basalt/base/src/button.tsx'),
    )
    const tsconfig = read(fx.dir, 'tsconfig.json')
    expect(tsconfig).toContain("// linewatch's web app")
    expect(tsconfig).toContain(
      '"basalt-ui/ui/button": ["./src/components/ui/button.tsx"],\n      "@/*": ["./src/*"]',
    )
    expect(manifestOf(fx.dir).ejected['src#button']).toEqual({
      path: 'src/components/ui/button.tsx',
      fromVersion: '3.0.0-fixture',
      seedDigest: seed?.digest,
      reason: 'status bar needs a pill size',
      origin: 'seed',
    })

    // The consumer edits its file: the composite must pick the edit up.
    writeFileSync(
      join(fx.dir, 'src/components/ui/button.tsx'),
      local.replace('data-slot="button"', `data-slot="button" ${EDIT}`),
    )
    expect(read(fx.dir, 'src/components/ui/button.tsx')).toContain(EDIT)

    const tsc = spawnSync(join(PKG_ROOT, 'node_modules/.bin/tsc'), ['-p', fx.dir], {
      encoding: 'utf8',
    })
    expect(tsc.stdout + tsc.stderr).toBe('')
    expect(tsc.status).toBe(0)

    await build({ root: fx.dir, configFile: join(fx.dir, 'vite.config.mjs'), logLevel: 'silent' })
    await build({
      root: fx.dir,
      configFile: join(fx.dir, 'vite.config.mjs'),
      logLevel: 'silent',
      build: { ssr: 'src/entry-server.tsx', outDir: 'dist-ssr' },
    })
    const server = (await import(pathToFileURL(join(fx.dir, 'dist-ssr/entry-server.js')).href)) as {
      render: () => string
    }
    const html = server.render()
    const saveBar = /<div data-slot="save-bar">(.*?)<\/div>/.exec(html)?.[1] ?? ''
    expect(saveBar).toContain(EDIT)
    expect(saveBar).toContain('Save')

    commitAll(fx.dir, 'eject button')
    const undone = run(fx, ['button', '--undo'])
    expect(undone.code).toBe(0)
    expect(snapshot(fx.dir)).toEqual(before)
    expect(existsSync(join(fx.dir, 'src/components'))).toBe(false)
    expect(existsSync(join(fx.dir, '.basalt/base'))).toBe(false)
  }, 120_000)

  it('seedDigest equals sha256 of the tarball seed plus guard', () => {
    const fx = makeConsumer('linewatch')
    expect(run(fx, ['input', '--reason', 'r']).code).toBe(0)
    const seed = read(fx.pkg, 'src/ui/input.tsx')
    const guard = read(fx.pkg, 'src/ui/input.guard.ts')
    const digest = new Bun.CryptoHasher('sha256').update(`${seed}\0${guard}`).digest('hex')
    expect(manifestOf(fx.dir).ejected['src#input']?.['seedDigest']).toBe(digest)
    expect(seedDigest(seed, guard)).toBe(digest)
  })

  it('an unknown flag exits 1 naming it, writing nothing', () => {
    const fx = makeConsumer('linewatch')
    const before = snapshot(fx.dir)
    const result = run(fx, ['button', '--reason', 'r', '--bogus'])
    expect(result.code).toBe(1)
    expect(result.log).toContain('--bogus')
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('a second eject of the same name exits 1, writing nothing', () => {
    const fx = makeConsumer('linewatch')
    expect(run(fx, ['button', '--reason', 'r']).code).toBe(0)
    const before = snapshot(fx.dir)
    const second = run(fx, ['button', '--reason', 'again'])
    expect(second.code).toBe(1)
    expect(second.log).toContain('already ejected')
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('eject --all without --raise exits 1 and budget.json is byte-identical', () => {
    const fx = makeConsumer('linewatch')
    writeFileSync(join(fx.dir, '.basalt/budget.json'), '{ "ejects": 3, "raises": [] }\n')
    const before = snapshot(fx.dir)
    const all = run(fx, ['--all', '--reason', 'shape C'])
    expect(all.code).toBe(1)
    expect(all.log).toContain('--raise')
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('eject --all --raise ejects every shipped seed and records the raise', () => {
    const fx = makeConsumer('linewatch', { seeds: ['button', 'input', 'switch', 'tabs'] })
    const all = run(fx, ['--all', '--reason', 'shape C', '--raise', 'F3 flipped'])
    expect(all.code).toBe(0)
    expect(Object.keys(manifestOf(fx.dir).ejected).toSorted()).toEqual([
      'src#button',
      'src#input',
      'src#switch',
      'src#tabs',
    ])
    const budget = parseBudget(read(fx.dir, '.basalt/budget.json'))
    expect('budget' in budget && budget.budget).toMatchObject({
      ejects: 4,
      raises: [{ field: 'ejects', from: 3, to: 4, consumer: 'F3 flipped' }],
    })
  })

  it('--raise without a budget.json seeds each root its own floor, the lowest as profileFloor', () => {
    const fx = makeConsumer('linewatch', { seeds: ['button'] })
    rmSync(join(fx.dir, '.basalt/budget.json'), { force: true })
    const manifest = JSON.parse(read(fx.dir, '.basalt/manifest.json')) as Record<string, unknown>
    manifest['profile'] = 'app'
    manifest['roots'] = { src: 'app', theme: 'tokens' }
    writeFileSync(join(fx.dir, '.basalt/manifest.json'), JSON.stringify(manifest))
    const result = run(fx, ['button', '--reason', 'r', '--raise', 'c', '--app', 'src'])
    expect(result.log).not.toContain('✖')
    const budget = parseBudget(read(fx.dir, '.basalt/budget.json'))
    expect('budget' in budget && budget.budget).toMatchObject({
      profileFloor: 'tokens',
      rootFloors: { src: 'app', theme: 'tokens' },
    })
  })

  it('refuses a budget.json of a newer format and leaves it', () => {
    const fx = makeConsumer('linewatch', { seeds: ['button'] })
    const text = '{ "format": 99, "ejects": 3, "adopted": 0 }\n'
    writeFileSync(join(fx.dir, '.basalt/budget.json'), text)
    const result = run(fx, ['button', '--reason', 'r', '--raise', 'c'])
    expect(result.code).toBe(1)
    expect(result.log).toContain('newer')
    expect(read(fx.dir, '.basalt/budget.json')).toBe(text)
  })

  it('a seed importing core and tokens ejects with the published specifiers', () => {
    const fx = makeConsumer('linewatch', { seeds: ['card', 'status'] })
    const result = run(fx, ['card', '--reason', 'r'])
    expect(result.code).toBe(0)
    const local = read(fx.dir, 'src/components/ui/card.tsx')
    expect(local).toContain("from 'basalt-ui/core/phase'")
    expect(local).toContain("from 'basalt-ui/core/phase-boundary'")
    expect(local).not.toContain("'../core/")
    expect(run(fx, ['status', '--reason', 'r']).code).toBe(0)
    expect(read(fx.dir, 'src/components/ui/status.tsx')).toContain("from 'basalt-ui/tokens'")
  })

  it('a seed importing a package path with no published specifier exits 1, writing nothing', () => {
    const fx = makeConsumer('linewatch', { seeds: ['card'] })
    writeFileSync(
      join(fx.pkg, 'src/ui/card.tsx'),
      "import { x } from '../common/x'\nexport const card = x\n",
    )
    const before = snapshot(fx.dir)
    const card = run(fx, ['card', '--reason', 'r'])
    expect(card.code).toBe(1)
    expect(card.log).toContain("'../common/x'")
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('--all over the full shipped set ejects every seed, none refused', () => {
    const fx = makeConsumer('linewatch')
    const all = run(fx, ['--all', '--reason', 'shape C', '--raise', 'F3 flipped'])
    expect(all.log).not.toContain('which no published specifier exports')
    expect(all.code).toBe(0)
    expect(Object.keys(manifestOf(fx.dir).ejected)).toHaveLength(seedNames(fx.pkg).length)
  })

  it('exits 1 without basalt() in the app, writing nothing', () => {
    const fx = makeConsumer('linewatch')
    writeFileSync(join(fx.dir, 'vite.config.mjs'), 'export default { plugins: [] }\n')
    const before = snapshot(fx.dir)
    const result = run(fx, ['button', '--reason', 'r'])
    expect(result.code).toBe(1)
    expect(result.log).toContain('basalt()')
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('--lower brings both ceilings down to the counts and never past them', () => {
    const fx = makeConsumer('linewatch')
    writeFileSync(
      join(fx.dir, '.basalt/budget.json'),
      '{ "format": 2, "ejects": 3, "adopted": 0, "profileFloor": "parts", "raises": [] }\n',
    )
    const lowered = run(fx, ['--lower'])
    expect(lowered.code).toBe(0)
    expect(lowered.log).toContain('ejects 0')
    const budget = JSON.parse(read(fx.dir, '.basalt/budget.json')) as Record<string, unknown>
    expect(budget).toMatchObject({ ejects: 0, adopted: 0, raises: [] })

    expect(run(fx, ['button', '--reason', 'r', '--raise', 'a consumer']).code).toBe(0)
    writeFileSync(
      join(fx.dir, '.basalt/budget.json'),
      '{ "format": 2, "ejects": 5, "adopted": 0, "profileFloor": "parts", "raises": [] }\n',
    )
    expect(run(fx, ['--lower']).code).toBe(0)
    expect(JSON.parse(read(fx.dir, '.basalt/budget.json'))).toMatchObject({ ejects: 1 })

    writeFileSync(
      join(fx.dir, '.basalt/budget.json'),
      '{ "format": 2, "ejects": 0, "adopted": 0, "profileFloor": "parts", "raises": [] }\n',
    )
    const below = run(fx, ['--lower'])
    expect(below.code).toBe(0)
    expect(below.log).toContain('ejects 1 of 0')
    expect(JSON.parse(read(fx.dir, '.basalt/budget.json'))).toMatchObject({ ejects: 0, raises: [] })
    writeFileSync(
      join(fx.dir, '.basalt/budget.json'),
      '{ "format": 2, "ejects": 1, "adopted": 0, "profileFloor": "parts", "raises": [] }\n',
    )

    const before = snapshot(fx.dir)
    const again = run(fx, ['--lower'])
    expect(again.code).toBe(0)
    expect(again.log).toContain('unchanged')
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('--lower refuses any other flag or name and writes nothing', () => {
    const fx = makeConsumer('linewatch')
    const before = snapshot(fx.dir)
    for (const flags of [
      ['--lower', 'button'],
      ['--lower', '--all'],
      ['--lower', '--raise', 'x'],
    ]) {
      const refused = run(fx, flags)
      expect(refused.code).toBe(1)
    }
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('--undo refuses uncommitted changes', () => {
    const fx = makeConsumer('linewatch', { git: true })
    expect(run(fx, ['button', '--reason', 'r']).code).toBe(0)
    const before = snapshot(fx.dir)
    const undo = run(fx, ['button', '--undo'])
    expect(undo.code).toBe(1)
    expect(undo.log).toContain('uncommitted')
    expect(snapshot(fx.dir)).toEqual(before)
  })

  it('names the shipped primitives for an unknown name and requires --reason', () => {
    const fx = makeConsumer('linewatch')
    expect(run(fx, ['nope', '--reason', 'r']).log).toContain('Shipped: ')
    expect(run(fx, ['button']).code).toBe(1)
    expect(run(fx, ['--help']).code).toBe(0)
  })
})
