/**
 * The real doctor over a fresh `init`: what one writes, the other passes, for the `tokens` and `site`
 * profiles and for a root added by hand.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import type { Budget } from '../budget'
import { buildContext, runChecks } from '../doctor/index'
import { packageRoot, readFrameworkVersion } from '../project'
import { sync } from '../sync'
import { init } from './index'
import { peerPlan } from './steps'

const repos: string[] = []
afterEach(() => {
  for (const dir of repos.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const put = (dir: string, path: string, content: string): void => {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), content)
}
const read = (dir: string, path: string): string => readFileSync(join(dir, path), 'utf8')

/** A repo with basalt-ui and every peer of `profile` resolvable at the planned version. */
function repo(profile: 'tokens' | 'site' | 'app', scripts?: Record<string, string>): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-agrees-'))
  repos.push(dir)
  const pkgRoot = packageRoot()
  const version = readFrameworkVersion(pkgRoot)
  const plan = peerPlan(pkgRoot, profile, false, false, false)
  const versions = Object.entries({ ...plan.runtime, ...plan.dev }).map(
    ([name, spec]) => [name, /\d+\.\d+\.\d+/.exec(spec)?.[0] ?? '1.0.0'] as const,
  )
  mkdirSync(join(dir, '.git'))
  put(dir, 'bun.lock', '')
  put(
    dir,
    'package.json',
    JSON.stringify({
      name: 'fixture',
      dependencies: { 'basalt-ui': version, ...plan.runtime },
      devDependencies: plan.dev,
      ...(scripts === undefined ? {} : { scripts }),
    }),
  )
  // The real package (its built `dist`), so the hook and the seeded offenders run as in an app.
  for (const [name, installed] of versions) {
    if (name !== '@shadcn/lint') {
      put(dir, `node_modules/${name}/package.json`, JSON.stringify({ name, version: installed }))
    }
  }
  mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
  mkdirSync(join(dir, 'node_modules/@shadcn'), { recursive: true })
  symlinkSync(pkgRoot, join(dir, 'node_modules/basalt-ui'))
  symlinkSync(join(pkgRoot, 'node_modules/@shadcn/lint'), join(dir, 'node_modules/@shadcn/lint'))
  for (const bin of ['oxfmt', 'oxlint']) {
    symlinkSync(
      resolve(pkgRoot, `../../node_modules/.bin/${bin}`),
      join(dir, `node_modules/.bin/${bin}`),
    )
  }
  symlinkSync(join(pkgRoot, 'bin/basalt-ui.mjs'), join(dir, 'node_modules/.bin/basalt-ui'))
  put(dir, 'src/styles.css', '.page { color: var(--basalt-ink); }\n')
  return dir
}

async function run(dir: string, ...argv: string[]): Promise<string> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]): void => {
    log += `${args.join(' ')}\n`
  }
  try {
    await init(argv, dir, { run: () => true, doctor: async () => 0, bunVersion: '1.4.5' })
    return log
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

/** Each failing check as `<id> <detail>`. */
const failures = async (dir: string): Promise<string[]> =>
  (await runChecks(buildContext(dir, { baseRef: null })))
    .filter((r) => r.status === 'fail')
    .map((r) => `${r.id} ${r.detail}`)

const addRoot = (dir: string, root: string, profile: string): void => {
  const manifest = JSON.parse(read(dir, '.basalt/manifest.json')) as {
    roots: Record<string, string>
  }
  manifest.roots[root] = profile
  put(dir, '.basalt/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
}

/** Doctor check 1, the one that holds each root to its floor. */
const installCheck = async (dir: string): Promise<string | undefined> =>
  (await runChecks(buildContext(dir, { baseRef: null }), [1]))[0]?.status

const quietSync = (dir: string): void => {
  const saved = console.log
  console.log = () => {}
  try {
    sync({ pkgRoot: packageRoot() }, dir)
  } finally {
    console.log = saved
  }
}

describe('doctor passes what init wrote', () => {
  it('at tokens', async () => {
    const dir = repo('tokens')
    const log = await run(dir, '--profile', 'tokens', '--root', 'src')
    expect(await failures(dir)).toEqual([])
    expect(log).toContain('basalt-app/references/setup.md')
  })

  it('at tokens, appending to an oxlint script', async () => {
    const dir = repo('tokens', { lint: 'oxlint' })
    await run(dir, '--profile', 'tokens', '--root', 'src')
    expect(JSON.parse(read(dir, 'package.json')).scripts.lint).toBe('oxlint && basalt-ui lint')
  })

  it('at site, but for the one to-do it printed', async () => {
    const dir = repo('site')
    put(
      dir,
      'astro.config.mjs',
      read(
        resolve(import.meta.dirname, '../../../tests/fixtures/stock/create-astro'),
        'minimal.astro.config.mjs',
      ),
    )
    const log = await run(dir, '--profile', 'site', '--root', 'src')
    const todos = log.split('\n').filter((line) => line.startsWith('to do:'))
    expect(todos).toHaveLength(1)
    expect(todos[0]).toContain('set `site`')
    expect(todos[0]).toContain('crawl: {}')

    const open = await failures(dir)
    expect(open).toHaveLength(1)
    expect(open[0]).toContain('sets no site')
    expect(open[0]).toContain('sets no crawl')
    expect(open[0]).not.toContain('sitemap: install')

    put(
      dir,
      'astro.config.mjs',
      read(dir, 'astro.config.mjs')
        .replace('basaltAstro()', 'basaltAstro({ crawl: {} })')
        .replace('integrations:', "site: 'https://example.com',\n  integrations:"),
    )
    expect(await failures(dir)).toEqual([])
  })

  it('with a site root added by hand to an app install', async () => {
    const dir = repo('app')
    await run(dir, '--profile', 'app', '--root', 'apps/web/src')
    addRoot(dir, 'apps/site/src', 'site')
    put(dir, 'apps/site/src/words.ts', "export const title = 'Docs'\n")
    quietSync(dir)
    expect(await installCheck(dir)).toBe('pass')
    await run(dir, '--profile', 'site', '--root', 'apps/site/src')
    expect(await installCheck(dir)).toBe('pass')
  })

  it('floors a root added by --root at its own profile, beside a removed root and with no rootFloors', async () => {
    for (const edit of [
      (budget: Budget) => ({ ...budget, rootFloors: { ...budget.rootFloors, gone: 'app' } }),
      (budget: Budget) => ({ ...budget, rootFloors: undefined }),
    ]) {
      const dir = repo('app')
      await run(dir, '--profile', 'app', '--root', 'apps/web/src')
      const path = '.basalt/budget.json'
      put(dir, path, JSON.stringify(edit(JSON.parse(read(dir, path)) as Budget)))
      put(dir, 'apps/site/src/words.ts', "export const title = 'Docs'\n")
      await run(dir, '--profile', 'site', '--root', 'apps/site/src')
      expect(await installCheck(dir)).toBe('pass')
    }
  })

  it('but still fails an app root renamed to . at tokens', async () => {
    const dir = repo('app')
    await run(dir, '--profile', 'app', '--root', 'src')
    const manifest = JSON.parse(read(dir, '.basalt/manifest.json')) as { roots: unknown }
    manifest.roots = { '.': 'tokens' }
    put(dir, '.basalt/manifest.json', JSON.stringify(manifest))
    expect((await failures(dir)).join('\n')).toContain(
      '. declares tokens, below the profileFloor app',
    )
    await run(dir, '--profile', 'tokens', '--root', '.')
    expect((await failures(dir)).join('\n')).toContain('below the profileFloor app')
  })
})
