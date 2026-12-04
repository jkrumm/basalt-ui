/**
 * `bump-issues.ts` through its public `judge` and `run`, over a small basalt-ui repo with two tags and app repos with no
 * remote: each relevance rule, who counts as an app, and one open bump Issue per repo. No factory call leaves the test.
 */
import { afterAll, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { Forbidden, TITLE, judge, pinned3, run } from './bump-issues'
import type { Facts, Factory, Verdict } from './bump-issues'

const made: string[] = []
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true })
})

type Files = Record<string, string>

function commit(repo: string, files: Files, tag?: string): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), text)
  }
  const git = (...args: string[]): void => {
    const config = [
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@example.com',
      '-c',
      'core.hooksPath=/dev/null',
    ]
    const done = Bun.spawnSync(['git', ...config, ...args], { cwd: repo, stderr: 'pipe' })
    if (done.exitCode !== 0) throw new Error(done.stderr.toString())
  }
  git('init', '--quiet')
  git('add', '-A')
  git('commit', '--quiet', '--allow-empty', '-m', 'x')
  if (tag !== undefined) git('tag', tag)
}

const PKG = 'packages/basalt-ui'
const manifest = (version: string): string =>
  JSON.stringify({
    name: 'basalt-ui',
    version,
    exports: {
      '.': { types: './dist/index.d.ts', import: './dist/index.js' },
      './ui/*': { types: './dist/ui/*.d.ts', import: './dist/ui/*.js' },
    },
  })

const BASE: Files = {
  [`${PKG}/package.json`]: manifest('3.0.0'),
  [`${PKG}/src/index.ts`]: "export { Button } from './ui/button'\nexport * from './theme'\n",
  [`${PKG}/src/theme.ts`]: 'export const useTheme = () => 1\n',
  [`${PKG}/src/ui/button.tsx`]: 'export function Button() {\n  return null\n}\n',
  [`${PKG}/src/ui/pad.tsx`]: 'export function Pad() {\n  return null\n}\n',
  [`${PKG}/agent/rules/basalt.md`]: 'rule\n',
  [`${PKG}/CHANGELOG.md`]: '# Changelog\n',
}

type App = { pin?: string; code?: string; extra?: Files }

const appFiles = ({ pin = '3.0.0', code = '', extra = {} }: App): Files => ({
  'apps/web/package.json': JSON.stringify({ dependencies: { 'basalt-ui': pin } }, null, 2),
  'apps/web/src/main.tsx': code || 'export const nothing = 1\n',
  ...extra,
})

/** A source root holding the basalt-ui repo (v3.0.0, then `change` as v3.1.0) and the apps. */
function world(change: Files, apps: Record<string, App>) {
  const root = mkdtempSync(join(tmpdir(), 'bump-test-'))
  made.push(root)
  const repo = join(root, 'basalt-ui')
  mkdirSync(repo)
  commit(repo, BASE, 'v3.0.0')
  commit(repo, { [`${PKG}/package.json`]: manifest('3.1.0'), ...change }, 'v3.1.0')
  for (const [name, app] of Object.entries(apps)) {
    mkdirSync(join(root, name))
    commit(join(root, name), appFiles(app))
  }
  return { repo, root, from: 'v3.0.0', to: 'v3.1.0' }
}

const verdictsOf = (options: ReturnType<typeof world>): Map<string, Verdict> => {
  const { verdicts, failed } = judge(options)
  expect(failed).toEqual([])
  return new Map(verdicts.map((v) => [v.repo, v]))
}

const relevant = (verdicts: Map<string, Verdict>): string[] =>
  [...verdicts.values()].filter((v) => v.facts !== undefined).map((v) => v.repo)

const imports = (names: string, from = 'basalt-ui'): App => ({
  code: `import { ${names} } from '${from}'\n`,
})

const BUTTON_CHANGE: Files = {
  [`${PKG}/src/ui/button.tsx`]: 'export function Button() {\n  return 1\n}\n',
}

describe('relevance', () => {
  it('follows an imported name through the barrel to the changed file', () => {
    const verdicts = verdictsOf(
      world(BUTTON_CHANGE, {
        barrel: imports('Button'),
        subpath: imports('Button', 'basalt-ui/ui/button'),
        namespace: { code: "import * as ui from 'basalt-ui'\nui.Button\n" },
        unused: { code: "import * as ui from 'basalt-ui'\nui.useTheme\n" },
        theme: imports('useTheme'),
        other: imports('Pad', 'basalt-ui/ui/pad'),
      }),
    )
    expect(relevant(verdicts)).toEqual(['barrel', 'namespace', 'subpath'])
    expect(verdicts.get('subpath')?.matched.join()).toContain('basalt-ui/ui/button (Button)')
    expect(verdicts.get('other')?.reason).toContain('ui/button.tsx')
  })

  it('takes every app on a change of the agent layer', () => {
    const change = { [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }
    const verdicts = verdictsOf(world(change, { one: {}, two: imports('useTheme') }))
    expect(relevant(verdicts)).toEqual(['one', 'two'])
    expect(verdicts.get('one')?.matched.join()).toContain('needs sync')
  })

  it('takes the app a new migration row touches', () => {
    const rows = [{ id: 'peer-oxlint', since: '3.1.0', kind: 'replace', from: 'peer:oxlint' }]
    const change = {
      [`${PKG}/migrations/areas/lint.json`]: JSON.stringify({ schema: 1, area: 'lint', rows }),
    }
    const withPeer: App = {
      extra: { 'package.json': JSON.stringify({ devDependencies: { oxlint: '1.0.0' } }) },
    }
    const verdicts = verdictsOf(world(change, { linted: withPeer, plain: {} }))
    expect(relevant(verdicts)).toEqual(['linted'])
    expect(verdicts.get('linted')?.facts?.change).toContain('migration row peer-oxlint')
  })

  it('takes the app whose waiver the release fixes, and lists the waiver to drop', () => {
    const change = {
      [`${PKG}/CHANGELOG.md`]: '# Changelog\n## [3.1.0](url)\n* Fixed. <!-- upstream: 12 -->\n',
    }
    const verdicts = verdictsOf(
      world(change, {
        waiting: { code: '// own pad until basalt-ui has it, upstream:12\n' },
        unrelated: { code: '// upstream:99\n' },
      }),
    )
    expect(relevant(verdicts)).toEqual(['waiting'])
    expect(verdicts.get('waiting')?.facts?.change).toContain(
      'apps/web/src/main.tsx:1 (upstream:12)',
    )
  })
})

describe('what an app reads', () => {
  it('takes the whole module for a dynamic import beside a named type', () => {
    const code =
      "import type { useTheme } from 'basalt-ui'\nexport const lazy = () => import('basalt-ui')\n"
    expect(relevant(verdictsOf(world(BUTTON_CHANGE, { lazy: { code } })))).toEqual(['lazy'])
  })

  it('keeps a workspace package whose spec names no major, and drops a 2.x one', () => {
    const part = (spec: string): Files => ({
      'packages/ui/package.json': JSON.stringify({ peerDependencies: { 'basalt-ui': spec } }),
      'packages/ui/src/index.ts': "import { Button } from 'basalt-ui'\n",
    })
    const apps = { starred: { extra: part('*') }, legacy: { extra: part('2.29.0') } }
    expect(relevant(verdictsOf(world(BUTTON_CHANGE, apps)))).toEqual(['starred'])
  })

  it('matches a preset by path: a changed one counts, a mistyped one fails nothing', () => {
    const change = { [`${PKG}/configs/oxfmt.json`]: '{}\n' }
    const hook = (ref: string): App => ({ extra: { 'lefthook.yml': `# ${ref}\n` } })
    const verdicts = verdictsOf(
      world(change, {
        preset: hook('basalt-ui/configs/oxfmt.json.'),
        mistyped: hook('basalt-ui/configs/oxlint-<profile>.json'),
      }),
    )
    expect(relevant(verdicts)).toEqual(['preset'])
  })

  it('has nothing to judge in a repo with no commit', () => {
    const options = world(BUTTON_CHANGE, {})
    Bun.spawnSync(['git', 'init', '--quiet', join(options.root, 'fresh')])
    expect(judge(options)).toMatchObject({ verdicts: [], failed: [] })
  })
})

describe('apps', () => {
  it('are the 3.x repos of the root, never basalt-ui, a trial or a 2.x app', () => {
    const change = { [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }
    const verdicts = verdictsOf(
      world(change, {
        caret: { pin: '^3' },
        old: { pin: '2.29.0' },
        'basalt-trial-1': {},
        workspace: { pin: 'workspace:*' },
      }),
    )
    expect([...verdicts.keys()]).toEqual(['caret'])
  })

  it.each([
    ['3.2.0', '3.2.0'],
    ['^3', '3.0.0'],
    ['~3.1', '3.1.0'],
    ['3.x', '3.0.0'],
    ['^2.7.3', null],
    ['file:./vendor/basalt-ui-3.0.0.tgz', null],
  ])('reads %s as %s', (spec, pin) => {
    expect(pinned3(spec)).toBe(pin)
  })
})

type Call = { verb: string; repo: string; key?: string; facts?: Facts }

function fakeFactory(open: { id: string; title: string }[] = [], forbidden = false) {
  const calls: Call[] = []
  const factory: Factory = {
    openIssues: () => open,
    file: (repo, title, key, facts) => {
      if (forbidden) throw new Forbidden('lead token')
      calls.push({ verb: 'file', repo, key, facts })
      open.push({ id: 'issue_1', title })
      return 'issue_1'
    },
    amend: (id, facts) => {
      calls.push({ verb: 'amend', repo: id, facts })
    },
    signal: (repo) => {
      calls.push({ verb: 'signal', repo })
    },
  }
  return { factory, calls }
}

describe('filing', () => {
  const app = { web: imports('Button') }
  const silent = (): void => {}

  it('files one Issue under the key of repo and version', () => {
    const { factory, calls } = fakeFactory()
    expect(run({ ...world(BUTTON_CHANGE, app), dryRun: false }, factory, silent)).toBe(true)
    expect(calls.map((c) => [c.verb, c.repo, c.key])).toEqual([
      ['file', 'web', 'basalt-bump-web-3.1.0'],
    ])
    expect(calls[0]?.facts?.why).toContain('basalt-ui 3.1.0')
  })

  it('amends the open bump Issue instead of filing a second', () => {
    const { factory, calls } = fakeFactory([{ id: 'issue_7', title: TITLE }])
    run({ ...world(BUTTON_CHANGE, app), dryRun: false }, factory, silent)
    expect(calls.map((c) => [c.verb, c.repo])).toEqual([['amend', 'issue_7']])
  })

  it('files a signal when the token may not file', () => {
    const { factory, calls } = fakeFactory([], true)
    expect(run({ ...world(BUTTON_CHANGE, app), dryRun: false }, factory, silent)).toBe(true)
    expect(calls.map((c) => [c.verb, c.repo])).toEqual([['signal', 'web']])
  })

  it('files nothing on a dry run, and prints the verdict and the facts', () => {
    const { factory, calls } = fakeFactory()
    const lines: string[] = []
    const apps = { ...app, quiet: imports('useTheme') }
    run({ ...world(BUTTON_CHANGE, apps), dryRun: true }, factory, (line) => lines.push(line))
    expect(calls).toEqual([])
    expect(lines.join('\n')).toContain('web (pins 3.0.0): relevant:')
    expect(lines.join('\n')).toContain('quiet (pins 3.0.0): not relevant:')
    expect(lines.join('\n')).toContain('"acceptance"')
  })

  it('covers the releases an app skipped, back to its pin', () => {
    const { repo, root } = world(BUTTON_CHANGE, app)
    const rule = { [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }
    commit(repo, { [`${PKG}/package.json`]: manifest('3.2.0'), ...rule }, 'v3.2.0')
    const verdicts = verdictsOf({ repo, root, from: 'v3.1.0', to: 'v3.2.0' })
    expect(verdicts.get('web')?.matched.join()).not.toContain('ui/button')
    expect(verdicts.get('web')?.facts?.why).toContain('ui/button')
    expect(verdicts.get('web')?.facts?.change).toContain('--from 3.0.0')
  })
})
