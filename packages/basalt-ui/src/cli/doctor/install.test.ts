import { afterEach, describe, expect, it } from 'bun:test'

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { TAURI_API, TAURI_CLI } from '../init/tauri-target'
import { tauriPinWarnings } from './tauri-pins'
import { cleanupTrees, editManifest, HEALTHY, makeTree, runCheck } from './fixture.test'
import type { Patch } from './fixture.test'
import { profileFor } from './install'

/** Commits the tree with its manifest, so `HEAD` holds the roots declared now. */
function commitManifest(dir: string): void {
  const git = (...args: string[]): void => {
    execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      stdio: 'ignore',
    })
  }
  git('init', '-q')
  git('add', '-f', '.basalt/manifest.json')
  git('commit', '-q', '-m', 'base')
}

afterEach(cleanupTrees)

const PKG = join(import.meta.dir, '../../..')

const UNMEASURED = 'no Astro demo or measurement yet'
const INTERNAL = 'a helper of other parts, no part of its own'
/** Every `ui/*` export a `site` root may not import, and why it has no `ASTRO_PARTS` row. */
const NOT_FOR_SITES: Record<string, string> = {
  'calendar-grid': INTERNAL,
  'checkbox-matrix': UNMEASURED,
  'choice-card': UNMEASURED,
  'confirm-dialog': UNMEASURED,
  'context-menu': UNMEASURED,
  'control-group': UNMEASURED,
  'document-list': UNMEASURED,
  'document-tabs': UNMEASURED,
  'drag-auto-scroll': INTERNAL,
  entity: UNMEASURED,
  belt: UNMEASURED,
  'change-mark': UNMEASURED,
  'checkbox-box': INTERNAL,
  'header-actions': INTERNAL,
  'leave-confirm': UNMEASURED,
  lightbox: UNMEASURED,
  'list-sheet': INTERNAL,
  'overlay-presenter': INTERNAL,
  'overlay-sheet': INTERNAL,
  'password-input': UNMEASURED,
  photo: UNMEASURED,
  'popup-anchor': INTERNAL,
  'popup-size-vars': INTERNAL,
  'radio-values': INTERNAL,
  'form-values': INTERNAL,
  'outside-field': INTERNAL,
  'quick-picks': UNMEASURED,
  'remote-pad': UNMEASURED,
  'smart-input': UNMEASURED,
  'sortable-list': UNMEASURED,
  'suggest-input': UNMEASURED,
  toast: UNMEASURED,
  tree: UNMEASURED,
}

describe('check 1: what a site may import from ui', () => {
  const exports = (
    JSON.parse(readFileSync(join(PKG, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>
    }
  ).exports
  const modules = readdirSync(join(PKG, 'src/ui'))
    .filter((f) => /\.tsx?$/.test(f) && !/\.(?:test|guard)\./.test(f))
    .map((f) => f.replace(/\.tsx?$/, ''))
    .filter((m) => exports[`./ui/${m}`] !== null)

  it('allows every ui export or names why not', () => {
    const refused = modules.filter((m) => profileFor(`basalt-ui/ui/${m}`, 'site') !== 'site')
    // A new name: give it a playground-astro demo and matrix row, or a reason in NOT_FOR_SITES.
    expect(refused.toSorted()).toEqual(Object.keys(NOT_FOR_SITES).toSorted())
  })

  it('allows the measured parts of another name', () => {
    expect(profileFor('basalt-ui/ui/copy-button', 'site')).toBe('site')
    expect(profileFor('basalt-ui/ui/table', 'site')).toBe('site')
  })
})

describe('check 1: manifest', () => {
  it('passes on a healthy tree', async () => {
    expect((await runCheck(makeTree('app'), 1)).status).toBe('pass')
  })

  it('fails when the manifest is missing', async () => {
    const r = await runCheck(makeTree('app', { '.basalt/manifest.json': null }), 1)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('missing')
  })

  it('fails when the declared profile is below the subpaths the code imports', async () => {
    const dir = makeTree('bridge', {
      'src/page.tsx': "import { Button } from 'basalt-ui/ui/button'\nexport const x = Button\n",
    })
    const r = await runCheck(dir, 1)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('basalt-ui/ui/button')
    expect(r.detail).toContain('needs parts')
  })

  it('passes a site root whose Astro page imports the static parts', async () => {
    const page = readFileSync(
      new URL('../../../test/fixtures/site/src/pages/index.astro', import.meta.url),
      'utf8',
    )
    expect((await runCheck(makeTree('site', { 'src/pages/index.astro': page }), 1)).status).toBe(
      'pass',
    )
  })

  it('passes a site root that imports a ui part of the Astro part table, for an island', async () => {
    const dir = makeTree('site', {
      'src/islands/Counter.tsx': "import { Button } from 'basalt-ui/ui/button'\n",
    })
    expect((await runCheck(dir, 1)).status).toBe('pass')
  })

  it('passes a site island that imports a forms part of the table (slider, switch)', async () => {
    const dir = makeTree('site', {
      'src/islands/Knobs.tsx':
        "import { Slider } from 'basalt-ui/ui/slider'\nimport { Switch } from 'basalt-ui/ui/switch'\n",
    })
    expect((await runCheck(dir, 1)).status).toBe('pass')
  })

  it('passes a site island that imports swatch-picker, an interaction part of the table', async () => {
    const dir = makeTree('site', {
      'src/islands/Swatches.tsx': "import { SwatchPicker } from 'basalt-ui/ui/swatch-picker'\n",
    })
    expect((await runCheck(dir, 1)).status).toBe('pass')
  })

  it('passes a site island that imports one-time-code and tag-input, measured in the Astro matrix', async () => {
    const dir = makeTree('site', {
      'src/islands/Codes.tsx':
        "import { OneTimeCode } from 'basalt-ui/ui/one-time-code'\nimport { TagInput } from 'basalt-ui/ui/tag-input'\n",
    })
    expect((await runCheck(dir, 1)).status).toBe('pass')
  })

  it('passes a site island that imports avatar and calendar, measured in the Astro matrix', async () => {
    const dir = makeTree('site', {
      'src/islands/People.tsx':
        "import { Avatar } from 'basalt-ui/ui/avatar'\nimport { Calendar } from 'basalt-ui/ui/calendar'\n",
    })
    expect((await runCheck(dir, 1)).status).toBe('pass')
  })

  it('fails a site root that imports a ui primitive the part table does not measure', async () => {
    const dir = makeTree('site', {
      'src/pages/index.astro': "---\nimport { Toast } from 'basalt-ui/ui/toast'\n---\n",
    })
    const r = await runCheck(dir, 1)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('needs parts')
  })

  it('fails when the recorded version is below the gate floor', async () => {
    const dir = makeTree('app')
    editManifest(dir, (m) => void (m.version = '1.0.0'))
    const r = await runCheck(dir, 1)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('gate floor')
  })
})

describe('check 1: declared roots', () => {
  it('fails when a root is a file', async () => {
    const dir = makeTree('app', { 'src/index.ts': 'export {}\n' })
    editManifest(dir, (m) => void (m.roots = { 'src/index.ts': 'app' }))
    const r = await runCheck(dir, 1, { ...HEALTHY, baseRef: null })
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('src/index.ts is a file')
  })

  it('fails when a root declared at the base ref is narrowed to a subdirectory', async () => {
    const dir = makeTree('app', { 'src/features/x.ts': 'export {}\n' })
    editManifest(dir, (m) => void (m.roots = { src: 'app' }))
    commitManifest(dir)
    editManifest(dir, (m) => void (m.roots = { 'src/features': 'app' }))
    const r = await runCheck(dir, 1, { ...HEALTHY, baseRef: 'HEAD' })
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('root src was declared at HEAD and is no longer covered')
  })

  it('passes a root widened or kept against the base ref', async () => {
    const dir = makeTree('app', { 'src/features/x.ts': 'export {}\n' })
    editManifest(dir, (m) => void (m.roots = { 'src/features': 'app' }))
    commitManifest(dir)
    editManifest(dir, (m) => void (m.roots = { src: 'app' }))
    expect((await runCheck(dir, 1, { ...HEALTHY, baseRef: 'HEAD' })).status).toBe('pass')
  })
})

describe('check 1: nested roots', () => {
  const part = "import { Card } from 'basalt-ui/cards'\nexport const x = Card\n"

  it('lets the most specific root own a file, so a parent tokens root skips it', async () => {
    const dir = makeTree('tokens', {
      'arena/entries/a/panel.tsx': part,
      'arena/entries/b/x.ts': '',
    })
    editManifest(dir, (m) => {
      m.roots = { 'arena/entries': 'tokens', 'arena/entries/a': 'site' }
    })
    expect((await runCheck(dir, 1, { ...HEALTHY, baseRef: null })).status).toBe('pass')
  })

  it('ranks a named root over the install root', async () => {
    const dir = makeTree('tokens', { 'a/panel.tsx': part })
    editManifest(dir, (m) => {
      m.roots = { '.': 'tokens', a: 'site' }
    })
    expect((await runCheck(dir, 1, { ...HEALTHY, baseRef: null })).status).toBe('pass')
  })

  it('still fails a file that only the parent root owns', async () => {
    const dir = makeTree('tokens', { 'arena/entries/b/panel.tsx': part })
    editManifest(dir, (m) => {
      m.roots = { 'arena/entries': 'tokens', 'arena/entries/a': 'site' }
    })
    const r = await runCheck(dir, 1, { ...HEALTHY, baseRef: null })
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('arena/entries declares tokens')
  })
})

describe('check 2: installed against declared version', () => {
  it('passes when they match', async () => {
    expect((await runCheck(makeTree('app'), 2)).status).toBe('pass')
  })

  it('fails on drift and names the way back', async () => {
    const dir = makeTree('app')
    editManifest(dir, (m) => void (m.version = '2.0.0'))
    const r = await runCheck(dir, 2)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('run `npm install`, then `basalt-ui sync`')
  })

  it('fails when basalt-ui is not installed', async () => {
    const r = await runCheck(makeTree('app', { 'node_modules/basalt-ui': null }), 2)
    expect(r.status).toBe('fail')
  })

  it('is SKIPPED when there is no manifest to compare against', async () => {
    const r = await runCheck(makeTree('app', { '.basalt/manifest.json': null }), 2)
    expect(r.status).toBe('skipped')
  })
})

/** A workspace whose app is `apps/room`, with basalt-ui declared at the root. */
const workspace = (app: object, rootPkg: object = {}): Record<string, string | null> => ({
  'package.json': JSON.stringify({
    name: 'repo',
    private: true,
    workspaces: ['apps/*'],
    basalt: { app: 'apps/room' },
    dependencies: { 'basalt-ui': '2.29.0' },
    ...rootPkg,
  }),
  'apps/room/package.json': JSON.stringify({ name: 'room', ...app }),
})

const tauriApp = (cargo: string, pkg: Record<string, string>, extra: Patch = {}): string => {
  const dir = makeTree('app', { 'src-tauri/Cargo.toml': cargo, ...extra })
  const path = join(dir, 'package.json')
  const json = JSON.parse(readFileSync(path, 'utf8')) as {
    dependencies: Record<string, string>
  }
  Object.assign(json.dependencies, pkg)
  writeFileSync(path, JSON.stringify(json))
  return dir
}

describe('check 3: Tauri pins', () => {
  it('warns, never fails, on a pin older than the shipped one, naming both versions', async () => {
    const dir = tauriApp(
      '[dependencies]\ntauri = "=3.0.0-alpha.2"\nserde = "1"\n\n[build-dependencies.tauri-build]\nversion = "2"\n',
      { [TAURI_CLI.name]: '^2.9.0', [TAURI_API.name]: TAURI_API.version },
    )
    const result = await runCheck(dir, 3)
    expect(result.status).toBe('pass')
    expect(result.warnings).toEqual([
      `package.json: ${TAURI_CLI.name} ^2.9.0 is older than the shipped ${TAURI_CLI.version}`,
      `src-tauri/Cargo.toml: tauri =3.0.0-alpha.2 is older than the shipped ${TAURI_CLI.version}`,
      expect.stringContaining('src-tauri/Cargo.toml: tauri-build 2 is older than the shipped 3.'),
    ])
  })

  it('reads a pin a Cargo workspace owns', async () => {
    const dir = tauriApp(
      '[dependencies]\ntauri = { workspace = true }\ntauri-plugin-log.workspace = true\n',
      {},
      {
        'Cargo.toml':
          '[workspace]\nmembers = ["src-tauri"]\n[workspace.dependencies]\ntauri = "2.1"\n',
        '.git/HEAD': 'ref: refs/heads/main\n',
      },
    )
    expect((await runCheck(dir, 3)).warnings).toEqual([
      `src-tauri/Cargo.toml (workspace): tauri 2.1 is older than the shipped ${TAURI_CLI.version}`,
      'src-tauri/Cargo.toml: tauri-plugin-log is inherited from a workspace that does not declare it',
    ])
  })

  it('finds a Cargo workspace above the install root, as init does', () => {
    const repo = makeTree('app', {
      '.git/HEAD': 'ref: refs/heads/main\n',
      'Cargo.toml': '[workspace]\n[workspace.dependencies]\ntauri = "2.1"\n',
      'apps/web/src-tauri/Cargo.toml': '[dependencies]\ntauri = { workspace = true }\n',
    })
    const root = join(repo, 'apps/web')
    expect(tauriPinWarnings(root, PKG, [{ dir: root, deps: {} }])).toEqual([
      `src-tauri/Cargo.toml (workspace): tauri 2.1 is older than the shipped ${TAURI_CLI.version}`,
    ])
  })

  it('reads a workspace up to the install root where there is no git', () => {
    const root = makeTree('app', {
      'Cargo.toml': '[workspace]\n[workspace.dependencies]\ntauri = "2.1"\n',
      'src-tauri/Cargo.toml': '[dependencies]\ntauri = { workspace = true }\n',
    })
    rmSync(join(root, '.git'), { recursive: true, force: true })
    expect(tauriPinWarnings(root, PKG, [{ dir: root, deps: {} }])).toEqual([
      `src-tauri/Cargo.toml (workspace): tauri 2.1 is older than the shipped ${TAURI_CLI.version}`,
    ])
  })

  it('says nothing about the shipped pins or a newer one', async () => {
    const template = readFileSync(join(PKG, 'agent/templates/tauri/Cargo.toml.tpl'), 'utf8')
    const dir = tauriApp(template.replace(/__\w+__\n?/g, ''), {
      [TAURI_CLI.name]: TAURI_CLI.version,
      [TAURI_API.name]: '^3.0.0',
    })
    expect((await runCheck(dir, 3)).warnings).toBeUndefined()
  })
})

describe('check 3: peers and ai-major-parity', () => {
  it('passes on a healthy tree', async () => {
    expect((await runCheck(makeTree('app'), 3)).status).toBe('pass')
  })

  it('fails when a peer the profile needs is not declared', async () => {
    const dir = makeTree('app', {
      'package.json': JSON.stringify({ name: 'app', dependencies: { react: '^19.3.0' } }),
    })
    const r = await runCheck(dir, 3)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('tailwindcss is not declared')
  })

  it('names each app peer init installs when it is missing: build plugins and the app runtime', async () => {
    const files = (drop: string): Record<string, string | null> => ({
      [`node_modules/${drop}`]: null,
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: Object.fromEntries(
          Object.entries({
            'basalt-ui': '2.29.0',
            react: '^19.3.0',
            'react-dom': '^19.3.0',
            tailwindcss: '4.3.5',
            '@tanstack/react-router': '^1.170.19',
            '@tanstack/react-query': '^5.104.0',
            '@tailwindcss/vite': '4.3.5',
            '@tanstack/router-plugin': '1.168.40',
          }).filter(([name]) => name !== drop),
        ),
      }),
    })
    for (const peer of [
      '@tailwindcss/vite',
      '@tanstack/router-plugin',
      '@tanstack/react-query',
      '@tanstack/react-router',
    ]) {
      const r = await runCheck(makeTree('app', files(peer)), 3)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain(`${peer} is not declared`)
    }
  })

  const withEngine = (installed: string, source = ''): Record<string, string | null> => {
    const base = JSON.parse(readFileSync(`${makeTree('app')}/package.json`, 'utf8')) as {
      dependencies: Record<string, string>
    }
    return {
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: { ...base.dependencies, '@tanstack/react-table': installed },
      }),
      'node_modules/@tanstack/react-table/package.json': JSON.stringify({ version: installed }),
      'src/columns.ts': source,
    }
  }

  it('advises removing an engine line nothing imports, and never fails on it', async () => {
    for (const installed of ['9.3.1', '9.2.8']) {
      const r = await runCheck(makeTree('app', withEngine(installed)), 3)
      expect(r.status).toBe('pass')
      expect(r.detail).toContain(
        'basalt-ui ships @tanstack/react-table and nothing here imports it',
      )
    }
  })

  it.each([
    ['eventsource-parser', '3.0.0'],
    ['yaml', '1.10.2'],
  ])(
    'holds no range over the stateless helper %s at the app own version',
    async (name, version) => {
      const base = JSON.parse(readFileSync(`${makeTree('app')}/package.json`, 'utf8')) as {
        dependencies: Record<string, string>
      }
      const r = await runCheck(
        makeTree('app', {
          'package.json': JSON.stringify({
            name: 'app',
            dependencies: { ...base.dependencies, [name]: version },
          }),
          [`node_modules/${name}/package.json`]: JSON.stringify({ version }),
          'src/helper.ts': `import * as helper from '${name}'\n`,
        }),
        3,
      )
      expect(r.status).toBe('pass')
    },
  )

  it('keeps an engine the app imports, and fails it only outside the shipped range', async () => {
    const source = "import type { SortingState } from '@tanstack/react-table'\n"
    const good = await runCheck(makeTree('app', withEngine('9.3.1', source)), 3)
    expect(good.status).toBe('pass')
    expect(good.detail).not.toContain('Advice')
    const bad = await runCheck(makeTree('app', withEngine('9.2.8', source)), 3)
    expect(bad.status).toBe('fail')
    expect(bad.detail).toContain('@tanstack/react-table 9.2.8')
    expect(bad.detail).toContain('two copies')
    expect(bad.detail).toContain('run npm install --save @tanstack/react-table@~9.3.1')
  })

  it('holds basalt-config as a peer: one copy at the peer range passes, a 1.0.0 copy beside it fails', async () => {
    const base = JSON.parse(readFileSync(`${makeTree('app')}/package.json`, 'utf8')) as {
      dependencies: Record<string, string>
    }
    const withConfig = (installed: string): Record<string, string | null> => ({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: { ...base.dependencies, 'basalt-config': '^1.1.1' },
      }),
      'node_modules/basalt-config/package.json': JSON.stringify({ version: installed }),
    })
    expect((await runCheck(makeTree('app', withConfig('1.1.1')), 3)).status).toBe('pass')
    const bad = await runCheck(makeTree('app', withConfig('1.0.0')), 3)
    expect(bad.status).toBe('fail')
    expect(bad.detail).toContain('basalt-config 1.0.0 is installed but basalt-ui declares ^1.1.1')
    expect(bad.detail).toContain("run npm install --save-dev 'basalt-config@^1.1.1 || ^2.0.0'")
  })

  it('holds a declared oxlint to its pin only where oxlint still lints', async () => {
    const base = JSON.parse(readFileSync(`${makeTree('app')}/package.json`, 'utf8')) as {
      dependencies: Record<string, string>
    }
    const tree = () =>
      makeTree('app', {
        'package.json': JSON.stringify({
          name: 'app',
          dependencies: { ...base.dependencies, oxlint: '1.90.0' },
        }),
        'node_modules/oxlint/package.json': JSON.stringify({ version: '1.90.0' }),
      })
    const before = await runCheck(tree(), 3, { bunVersion: '1.4.5' })
    expect(before.detail).toContain('oxlint 1.90.0 is installed but basalt-ui declares')
    const after = await runCheck(tree(), 3, { bunVersion: '1.5.0' })
    expect(after.detail).not.toContain('oxlint')
  })

  it('names a root package.json that declares no basalt-config beside an app that does', async () => {
    const base = JSON.parse(readFileSync(`${makeTree('app')}/package.json`, 'utf8')) as {
      dependencies: Record<string, string>
    }
    const app = JSON.stringify({
      name: 'web',
      dependencies: { ...base.dependencies, 'basalt-config': '^2.0.0' },
    })
    const dir = makeTree('app', {
      'package.json': JSON.stringify({ name: 'root', workspaces: ['apps/*'] }),
      'apps/web/package.json': app,
      'apps/web/src/a.ts': 'export const a = 1\n',
      '.basalt/manifest.json': JSON.stringify({
        profile: 'app',
        version: '3.0.0',
        roots: { 'apps/web/src': 'app' },
      }),
    })
    const r = await runCheck(dir, 3)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('basalt-config is not declared in the root package.json')
  })

  it('fails a profile peer installed outside its range and prints the declared spec', async () => {
    const r = await runCheck(
      makeTree('app', {
        'node_modules/tailwindcss/package.json': JSON.stringify({ version: '5.0.0' }),
      }),
      3,
    )
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('tailwindcss 5.0.0')
    expect(r.detail).toContain('run npm install --save tailwindcss@^4.3.5')
  })

  it('names the workspace app package in a missing, out-of-range and engine line', async () => {
    const files = {
      ...workspace({
        dependencies: { tailwindcss: '^4.3.5', '@tanstack/react-table': '9.2.8' },
      }),
      'apps/room/node_modules/tailwindcss/package.json': JSON.stringify({ version: '5.0.0' }),
      'apps/room/node_modules/@tanstack/react-table/package.json': JSON.stringify({
        version: '9.2.8',
      }),
      'apps/room/src/columns.ts': "import type { SortingState } from '@tanstack/react-table'\n",
    }
    const dir = makeTree('app', files)
    editManifest(dir, (m) => void (m.roots = { '.': 'app' }))
    const { detail } = await runCheck(dir, 3)
    expect(detail).toContain(
      '@tanstack/react-router is not declared (needed by profile app): run in apps/room: npm install',
    )
    expect(detail).toContain('declares ^4.3.5: run in apps/room: npm install')
    expect(detail).toContain('two copies: run in apps/room: npm install')
  })

  it('reads the app package it names, so a peer declared there is no longer missing', async () => {
    const dir = makeTree(
      'app',
      workspace({ dependencies: { '@tanstack/react-router': '^1.170.19' } }),
    )
    editManifest(dir, (m) => void (m.roots = { '.': 'app' }))
    const { detail } = await runCheck(dir, 3)
    expect(detail).not.toContain('@tanstack/react-router is not declared')
  })

  it('never prints a root install of a missing peer for a workspace whose app cannot be told', async () => {
    const dir = makeTree('app', {
      ...workspace({}, { basalt: { app: 'apps/nope' }, dependencies: { tailwindcss: '^4.3.5' } }),
      'node_modules/tailwindcss/package.json': JSON.stringify({ version: '5.0.0' }),
    })
    editManifest(dir, (m) => void (m.roots = { '.': 'app' }))
    const { detail } = await runCheck(dir, 3)
    expect(detail).toContain('is not declared (needed by profile app): run in the app package: npm')
    // A declared peer's package is known, so its line runs there.
    expect(detail).toContain('declares ^4.3.5: run npm install')
  })

  it('drops pnpm -w from the line of a workspace whose app cannot be told', async () => {
    const dir = makeTree('app', {
      ...workspace({}, { basalt: { app: 'apps/nope' }, dependencies: {} }),
      'pnpm-lock.yaml': '',
      'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n",
    })
    editManifest(dir, (m) => void (m.roots = { '.': 'app' }))
    const { detail } = await runCheck(dir, 3)
    expect(detail).toContain('run in the app package: pnpm add')
    expect(detail).not.toContain(' -w ')
  })

  it('passes a stable peer ahead of the tested floor but inside its caret range', async () => {
    const r = await runCheck(
      makeTree('app', {
        'node_modules/tailwindcss/package.json': JSON.stringify({ version: '4.3.6' }),
        'node_modules/@tailwindcss/vite/package.json': JSON.stringify({ version: '4.3.6' }),
      }),
      3,
    )
    expect(r.status).toBe('pass')
  })

  it('asks the site profile for astro and @astrojs/react', async () => {
    const r = await runCheck(makeTree('site', {}), 3)
    expect(r.status).toBe('pass')
    const base = JSON.parse(readFileSync(`${makeTree('site')}/package.json`, 'utf8')) as {
      dependencies: Record<string, string>
    }
    const { astro: _astro, ...rest } = base.dependencies
    const missing = await runCheck(
      makeTree('site', { 'package.json': JSON.stringify({ name: 'app', dependencies: rest }) }),
      3,
    )
    expect(missing.status).toBe('fail')
    expect(missing.detail).toContain('astro is not declared')
  })

  it('fails when a declared peer is not installed', async () => {
    const r = await runCheck(makeTree('app', { 'node_modules/react': null }), 3)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('react is declared but not installed')
  })

  it('does not ask a tokens-only app for peers', async () => {
    const r = await runCheck(makeTree('tokens', { 'node_modules/react': null }), 3)
    expect(r.status).toBe('pass')
  })

  const withAi = (ai: string, sdk: string, extra: object = {}): Record<string, string> => ({
    'package.json': JSON.stringify({
      name: 'app',
      ...extra,
      dependencies: {
        'basalt-ui': '2.29.0',
        react: '^19.3.0',
        'react-dom': '^19.3.0',
        tailwindcss: '4.3.5',
        '@tanstack/react-router': '^1.170.19',
        '@tanstack/react-query': '^5.104.0',
        '@tailwindcss/vite': '4.3.5',
        '@tanstack/router-plugin': '1.168.40',
        'basalt-config': '^1.1.1',
        ai,
        '@ai-sdk/react': sdk,
      },
    }),
  })

  it('fails when @ai-sdk/react does not pair with the ai major', async () => {
    const r = await runCheck(makeTree('app', withAi('^6.0.0', '^7.0.0')), 3)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('ai-major-parity')
  })

  it('passes the real pairing: ai 7 with @ai-sdk/react 4', async () => {
    expect((await runCheck(makeTree('app', withAi('^7.0.1', '^4.0.2')), 3)).status).toBe('pass')
  })

  it('fails when ai is on two majors across packages, and a written reason exempts it', async () => {
    const files = {
      ...withAi('^7.0.1', '^4.0.2'),
      'apps/api/package.json': JSON.stringify({ name: 'api', dependencies: { ai: '^5.0.0' } }),
      'apps/api/src/index.ts': 'export {}\n',
    }
    const dir = makeTree('app', files)
    editManifest(dir, (m) => void (m.roots['apps/api/src'] = 'bridge'))
    const split = await runCheck(dir, 3)
    expect(split.status).toBe('fail')
    expect(split.detail).toContain('majors 5 and 7')

    const reasoned = makeTree('app', {
      ...files,
      ...withAi('^7.0.1', '^4.0.2', {
        basalt: { aiMajorSkewReason: 'api streams on ai 5, neutralized upstream' },
      }),
    })
    editManifest(reasoned, (m) => void (m.roots['apps/api/src'] = 'bridge'))
    expect((await runCheck(reasoned, 3)).status).toBe('pass')
  })
})
