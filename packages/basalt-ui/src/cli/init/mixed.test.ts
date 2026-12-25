/**
 * One manifest, several profiles: an `app` root beside a `tokens` (or `site`) one. Each case runs the
 * real `init` on a temp workspace and reads doctor's manifest and app-wiring checks back.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { readBudget } from '../budget'
import { buildContext, runChecks } from '../doctor/index'
import { resolveAppDir } from '../project'
import { readManifest } from '../manifest'
import type { Manifest } from '../manifest'
import { init } from './index'

const repos: string[] = []
afterEach(() => {
  for (const dir of repos.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const put = (dir: string, path: string, content: string): void => {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), content)
}
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`

/** Two workspace Vite packages that both depend on basalt-ui; the arena takes only the token sheet. */
function workspace(root: Record<string, unknown> = { basalt: { app: 'apps/room' } }): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-mixed-'))
  repos.push(dir)
  mkdirSync(join(dir, '.git'))
  put(dir, 'package.json', json({ name: 'ws', workspaces: ['apps/*'], ...root }))
  put(dir, 'bun.lock', '')
  for (const app of ['room', 'arena']) {
    put(
      dir,
      `apps/${app}/package.json`,
      json({ name: app, dependencies: { 'basalt-ui': '3.0.0' } }),
    )
    put(dir, `apps/${app}/index.html`, '<html lang="en" data-theme="dark"></html>\n')
    put(dir, `apps/${app}/vite.config.ts`, 'export default { plugins: [] }\n')
    put(dir, `apps/${app}/src/main.ts`, "import './tokens.css'\n")
  }
  return dir
}

async function run(dir: string, ...argv: string[]): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]): void => {
    log += `${args.join(' ')}\n`
  }
  try {
    const code = await init(argv, dir, {
      run: () => true,
      doctor: async () => 0,
      bunVersion: '1.4.5',
    })
    return { code, log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

const app = (dir: string) => run(dir, '--profile', 'app', '--root', 'apps/room/src')
const arena = (dir: string) => run(dir, '--profile', 'tokens', '--root', 'apps/arena/src')

const manifestOf = (dir: string): Manifest => {
  const read = readManifest(dir)
  if (read === null || 'error' in read) throw new Error(read?.error ?? 'no manifest')
  return read.manifest
}
const budgetOf = (dir: string) => {
  const read = readBudget(dir)
  if ('error' in read) throw new Error(read.error)
  return read.budget
}
const check = async (dir: string, id: number): Promise<string> => {
  const [result] = await runChecks(buildContext(dir, { baseRef: null }), [id])
  return result?.detail ?? ''
}
const demote = (dir: string, root: string): void => {
  const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as {
    roots: Record<string, string>
  }
  manifest.roots[root] = 'tokens'
  writeFileSync(join(dir, '.basalt/manifest.json'), json(manifest))
}

describe('a tokens root beside an app root', () => {
  it('keeps the app profile, floors each root at its own and passes the manifest check', async () => {
    const dir = workspace()
    expect((await app(dir)).code).toBe(0)
    expect((await arena(dir)).code).toBe(0)

    expect(manifestOf(dir).profile).toBe('app')
    expect(budgetOf(dir)).toMatchObject({
      profileFloor: 'tokens',
      rootFloors: { 'apps/arena/src': 'tokens', 'apps/room/src': 'app' },
    })
    expect(await check(dir, 1)).not.toContain('profileFloor')
  })

  it('holds only the app root to app wiring', async () => {
    const dir = workspace()
    await app(dir)
    await arena(dir)
    const detail = await check(dir, 12)
    expect(detail).toContain('apps/room/vite.config.ts')
    expect(detail).not.toContain('apps/arena')
  })

  it('still names the app root declared down, in the manifest or by a second init', async () => {
    const edited = workspace()
    await app(edited)
    await arena(edited)
    demote(edited, 'apps/room/src')
    expect(await check(edited, 1)).toContain(
      'apps/room/src declares tokens, below the profileFloor app',
    )

    const again = workspace()
    await app(again)
    await run(again, '--profile', 'tokens', '--root', 'apps/room/src')
    expect(await check(again, 1)).toContain('below the profileFloor app')
  })

  it('gives a root added inside an app root that root’s floor', async () => {
    const dir = workspace()
    await app(dir)
    await run(dir, '--profile', 'tokens', '--root', 'apps/room/src/theme')
    expect(budgetOf(dir).profileFloor).toBe('app')
    expect(budgetOf(dir).rootFloors?.['apps/room/src/theme']).toBe('app')
  })

  it('changes nothing when run again', async () => {
    const dir = workspace()
    await app(dir)
    await arena(dir)
    const before = readFileSync(join(dir, '.basalt/budget.json'), 'utf8')
    await arena(dir)
    await app(dir)
    expect(readFileSync(join(dir, '.basalt/budget.json'), 'utf8')).toBe(before)
  })
})

describe('a site root beside an app root', () => {
  it('keeps the app profile and a TypeScript above the site range, which doctor names', async () => {
    const dir = workspace()
    put(dir, 'node_modules/typescript/package.json', json({ version: '7.0.2' }))
    put(
      dir,
      'apps/site/package.json',
      json({ name: 'site', devDependencies: { typescript: '7.0.2' } }),
    )
    await app(dir)
    const result = await run(dir, '--profile', 'site', '--root', 'apps/site/src')

    expect(manifestOf(dir).profile).toBe('app')
    expect(result.log).toContain('typescript 7.0.2 kept')
    expect(result.log).not.toContain('installing 6')
    expect(await check(dir, 3)).toContain('typescript 7.0.2 resolves for the site root')
  })

  it('never lowers a major above a peer range, however it is written', async () => {
    for (const [name, declared] of [
      ['tailwindcss', '5.0.0'],
      ['tailwindcss', '^5'],
      ['oxlint', '2.0.0-beta.1'],
    ] as const) {
      const dir = workspace()
      put(
        dir,
        'apps/room/package.json',
        json({
          name: 'room',
          dependencies: { 'basalt-ui': '3.0.0' },
          devDependencies: { [name]: declared },
        }),
      )
      const result = await app(dir)
      expect(result.log).toContain(`${name} ${declared} is above what basalt-ui supports`)
    }
  })
})

describe('two workspace Vite packages', () => {
  it('takes the one its app root sits in, without `basalt.app`', async () => {
    const dir = workspace({})
    expect((await app(dir)).code).toBe(0)
    expect((await arena(dir)).code).toBe(0)
    expect(resolveAppDir(dir)).toMatchObject({ rel: 'apps/room' })
  })

  it('refuses before the first write when nothing says which of two apps it is', async () => {
    const dir = workspace({})
    for (const name of ['room', 'arena']) {
      put(dir, `apps/${name}/src/main.ts`, "import { Button } from 'basalt-ui/ui/button'\n")
    }
    const result = await run(dir, '--profile', 'app', '--root', 'src')
    expect(result.code).toBe(1)
    expect(result.log).toContain('cannot tell which is the app')
    expect(result.log).toContain('Nothing was written')
    expect(() => readFileSync(join(dir, 'apps/room/src/tokens.css'))).toThrow()
    expect(readManifest(dir)).toBeNull()
  })

  it('names the root devDependencies its root lint config needs when the app sits below the root', async () => {
    const dir = workspace({})
    const result = await app(dir)
    expect(result.code).toBe(0)
    const line = result.log.split('\n').find((l) => l.startsWith('to do: the workspace root loads'))
    expect(line).toBeDefined()
    expect(line).toContain('basalt-ui@3.0.0')
    expect(line).toMatch(/oxlint@/)
    expect(line).toMatch(/oxfmt@/)
    expect(line).toMatch(/@shadcn\/lint@/)
  })

  it('names the basalt-ui version an app declares only as a peer', async () => {
    const dir = workspace({})
    put(
      dir,
      'apps/room/package.json',
      json({ name: 'room', peerDependencies: { 'basalt-ui': '3.0.0' } }),
    )
    const result = await app(dir)
    const line = result.log.split('\n').find((l) => l.startsWith('to do: the workspace root loads'))
    expect(line).toContain('basalt-ui@3.0.0')
  })

  it('names nothing at the root when the root already declares the lint tools', async () => {
    const dir = workspace({
      devDependencies: {
        'basalt-ui': '3.0.0',
        oxlint: '1.90.0',
        '@shadcn/lint': '1.0.0',
        oxfmt: '0.1.0',
        'basalt-config': '2.0.0',
      },
    })
    const result = await app(dir)
    expect(result.log).not.toContain('the workspace root loads')
  })

  it('refuses before the first write for a second app no root declares', async () => {
    const dir = workspace()
    put(dir, 'apps/arena/src/main.ts', "import { Button } from 'basalt-ui/ui/button'\n")
    const result = await app(dir)
    expect(result.log).toContain('Nothing was written')
    expect(readManifest(dir)).toBeNull()
  })
})

describe('token rows of a second root', () => {
  it('writes a tokens root its own sheet and no series sheet', async () => {
    const dir = workspace()
    await app(dir)
    const before = manifestOf(dir).tokens
    await arena(dir)
    expect(manifestOf(dir).tokens).toEqual([
      ...before,
      { out: 'apps/arena/src/tokens.css', format: 'css', flags: [] },
    ])
  })

  it('keeps the accent of the app when the app is run again', async () => {
    const dir = workspace()
    await run(dir, '--profile', 'app', '--root', 'apps/room/src', '--accent', '#0f8a7e')
    await arena(dir)
    const before = manifestOf(dir).tokens
    await run(dir, '--profile', 'app', '--neutral', 'slate')
    expect(manifestOf(dir).tokens).toEqual(
      before.map((row) =>
        row.out === 'apps/room/src/tokens.css'
          ? { ...row, flags: ['--accent', '#0f8a7e', '--neutral', 'slate'] }
          : row,
      ),
    )
  })

  it('gives a recorded root with no sheet its own, and leaves the app row alone', async () => {
    const dir = workspace()
    await run(dir, '--profile', 'app', '--root', 'apps/room/src', '--accent', '#0f8a7e')
    const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as {
      roots: Record<string, string>
    }
    manifest.roots['apps/arena/src'] = 'tokens'
    writeFileSync(join(dir, '.basalt/manifest.json'), json(manifest))
    const before = manifestOf(dir).tokens
    const sheet = readFileSync(join(dir, 'apps/room/src/tokens.css'), 'utf8')

    await run(dir, '--profile', 'tokens', '--root', 'apps/arena/src', '--accent', '#aa3377')

    expect(manifestOf(dir).tokens).toEqual([
      ...before,
      { out: 'apps/arena/src/tokens.css', format: 'css', flags: ['--accent', '#aa3377'] },
    ])
    expect(readFileSync(join(dir, 'apps/room/src/tokens.css'), 'utf8')).toBe(sheet)
  })
})
