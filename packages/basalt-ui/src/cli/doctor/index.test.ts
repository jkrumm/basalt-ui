import { afterEach, describe, expect, it } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { readManifest, writeManifest } from '../manifest'
import type { Manifest, Profile } from '../manifest'
import { cleanupTrees, commitTree, HEALTHY, makeTree } from './fixture.test'
import { buildContext, doctor, runChecks } from './index'

afterEach(cleanupTrees)

const PROFILES: Profile[] = ['tokens', 'site', 'bridge', 'parts', 'app']

/** `doctor` with both console streams captured. */
async function capture(dir: string, flags: string[] = []): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  const sink = (...args: unknown[]): void => {
    log += `${args.join(' ')}\n`
  }
  console.log = sink
  console.error = sink
  try {
    return { code: await doctor(dir, flags, HEALTHY), log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

describe('doctor and a missing Playwright', () => {
  it('names it with the install line and still exits by its other checks', async () => {
    const dir = makeTree('app')
    commitTree(dir)
    const healthy = await capture(dir)
    expect(healthy.code).toBe(0)
    expect(healthy.log).toContain('playwright is not installed')
    expect(healthy.log).toContain('playwright && npx playwright install chromium')
    expect(healthy.log).toContain('All 15 checks passed.')
    expect(
      healthy.log
        .split('\n')
        .filter((l) => l.includes('Playwright is not') || l.includes('playwright is not')),
    ).toHaveLength(1)

    const broken = await capture(makeTree('app', { 'src/router.tsx': null }))
    expect(broken.code).toBe(1)
    expect(broken.log).toContain('playwright is not installed')
  })
})

describe('doctor on a healthy tree', () => {
  it.each(PROFILES)('profile %s passes all fifteen checks', async (profile) => {
    const dir = makeTree(profile)
    commitTree(dir)
    const results = await runChecks(buildContext(dir, HEALTHY))
    expect(results.map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
    expect(results.filter((r) => r.status !== 'pass')).toEqual([])
  })

  it('exits 0, prints where docs/ and llms.txt resolve, and the closing line', async () => {
    const dir = makeTree('app')
    commitTree(dir)
    const { code, log } = await capture(dir)
    expect(code).toBe(0)
    expect(log).toContain('docs/ resolves at')
    expect(log).toContain('All 15 checks passed.')
  })
})

describe('doctor names a site that declares no marketing paths', () => {
  const NOTICE = 'no marketing paths declared'

  /** A site tree whose manifest takes `change`, committed as the others are. */
  function siteTree(change: Partial<Manifest> = {}): string {
    const dir = makeTree('site')
    const read = readManifest(dir)
    if (read === null || 'error' in read)
      throw new Error('the site fixture has no readable manifest')
    writeManifest(dir, { ...read.manifest, ...change })
    // A refused manifest prints no notice either: the listed case must be one that parses.
    expect(readManifest(dir)).toHaveProperty('manifest')
    commitTree(dir)
    return dir
  }

  it('prints the line for a site that declares none, and still exits 0', async () => {
    const { code, log } = await capture(siteTree())
    expect(code).toBe(0)
    expect(log).toContain(NOTICE)
  })

  it('prints nothing once a path is listed', async () => {
    const { log } = await capture(siteTree({ marketing: ['src/pages/landing'] }))
    expect(log).not.toContain(NOTICE)
  })

  it('prints nothing with the edit hook off', async () => {
    const { log } = await capture(siteTree({ hook: false }))
    expect(log).not.toContain(NOTICE)
  })

  it('prints nothing for a sibling install', async () => {
    const repo = mkdtempSync(join(tmpdir(), 'marketing-sibling-'))
    try {
      execFileSync('git', ['init', '-q'], { cwd: repo })
      const app = join(repo, 'apps', 'site-v3')
      cpSync(siteTree(), app, { recursive: true })
      rmSync(join(app, '.git'), { recursive: true, force: true })
      writeFileSync(join(app, 'package.json'), JSON.stringify({ basalt: { sibling: true } }))
      const { log } = await capture(app)
      expect(log).not.toContain(NOTICE)
    } finally {
      rmSync(repo, { recursive: true, force: true })
    }
  })
})

describe('doctor reports what it could not check', () => {
  it('a missing manifest fails check 1 and SKIPS every check that needs it, exiting 1', async () => {
    const dir = makeTree('app', { '.basalt/manifest.json': null })
    const { code, log } = await capture(dir)
    expect(code).toBe(1)
    expect(log).toContain('✖ 1 manifest')
    expect(log).toContain('⚠ SKIPPED 4 preset')
    expect(log).not.toContain('All 15 checks passed.')
  })

  it('a manifest with no profile fails and names init', async () => {
    const dir = makeTree('app', { '.basalt/manifest.json': '{"version":2,"managed":{}}' })
    const { code, log } = await capture(dir)
    expect(code).toBe(1)
    expect(log).toContain('basalt-ui init --profile')
  })

  it('a check that throws is SKIPPED, never a pass', async () => {
    const dir = makeTree('app', { '.basalt/hook.mjs': null })
    const results = await runChecks(buildContext(dir, { ...HEALTHY, pkgRoot: '/nonexistent' }), [4])
    expect(results[0]?.status).toBe('skipped')
  })
})
