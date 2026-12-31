/**
 * `bump-issues.ts` through its public `judge` and `run`, over a small basalt-ui repo with two tags and app repos with no
 * remote: each relevance rule, who counts as an app, and one open bump Issue per repo. No factory call leaves the test.
 */
import { afterAll, afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { migrate } from '../packages/basalt-ui/src/cli/migrate/index'
import { Forbidden, SIGNAL_LIMIT, TITLE, judge, pinned3, run, signalTitle } from './bump-issues'
import type { Facts, Factory, IssueOrigin, SignalAnswer, Verdict } from './bump-issues'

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

const NOBODY: IssueOrigin = { title: '', filer: null, plan: null }

/** A factory that knows these Issues; any other is nobody's ask. */
const knows = (issues: Record<number, IssueOrigin> = {}): Pick<Factory, 'issue'> => ({
  issue: (id) => issues[id] ?? NOBODY,
})

const verdictsOf = (
  options: ReturnType<typeof world>,
  issues?: Record<number, IssueOrigin>,
): Map<string, Verdict> => {
  const { verdicts, failed } = judge(options, knows(issues))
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
    expect(verdicts.get('one')?.matched.join()).not.toContain('sync')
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

describe('own asks', () => {
  const fixes = (id: number): Files => ({
    [`${PKG}/CHANGELOG.md`]: `# Changelog\n\n## [3.1.0]\n\n- Adds a part. <!-- upstream: ${id} -->\n`,
  })
  const asked = (origin: Partial<IssueOrigin>): Record<number, IssueOrigin> => ({
    42: { ...NOBODY, title: 'Add a part', ...origin },
  })

  it.each([
    ['the agent filer', { filer: { source: 'agent:web' } }],
    ['a plan-row filer', { filer: { plan: 'web:some-row' } }],
    ['the plan it stands in', { plan: 'web/some-plan' }],
  ])('files for an app that filed it, read by %s, with no import change', (_, origin) => {
    const web = verdictsOf(world(fixes(42), { web: {} }), asked(origin)).get('web')
    expect(web?.matched).toEqual(['fixes its own asks: issue_42'])
    expect(web?.facts?.change).toContain(
      'use each, or give a one-line reason: issue_42 Add a part.',
    )
    expect(web?.facts?.acceptance).toContain('each of issue_42 is used in the app')
  })

  it.each([
    ['another agent', { filer: { source: 'agent:web-two' } }],
    ["another app's plan", { filer: { plan: 'web-two:row' }, plan: 'web-two/plan' }],
    ['a session in a folder of that name', { filer: null }],
  ])('adds nothing for an Issue filed by %s', (_, origin) => {
    const verdicts = verdictsOf(world(fixes(42), { web: {} }), asked(origin))
    expect(relevant(verdicts)).toEqual([])
  })

  it('leaves out an ask the app already has at its pin', () => {
    const verdicts = verdictsOf(
      world(fixes(42), { web: { pin: '3.1.0' } }),
      asked({ plan: 'web/p' }),
    )
    expect(relevant(verdicts)).toEqual([])
  })

  it('fails the app when an Issue cannot be read', () => {
    const issue = (): IssueOrigin => {
      throw new Error('factory issue show: down')
    }
    const judged = judge(world(fixes(42), { web: {} }), { issue })
    expect(judged.failed).toEqual(['web: not judged: factory issue show: down'])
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
    expect(judge(options, knows())).toMatchObject({ verdicts: [], failed: [] })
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

type Call = {
  verb: string
  repo: string
  key?: string
  facts?: Facts
  title?: string
  text?: string
}

const FILED: SignalAnswer = { outcome: 'filed', detail: 'new', issue: 'issue_9', reason: null }

/** Intake's fingerprint of a title (software-factory intake/rules.ts, `fingerprintOf`): versions kept, other digits and punctuation out. */
const intakeKey = (title: string): string => {
  const versions = [...title.matchAll(/\d+\.\d+\.\d+/g)].map((m) => m[0]).join(' ')
  const words = title
    .toLowerCase()
    .replace(/\d+\.\d+\.\d+/g, ' ')
    .replace(/[\p{N}\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return `${words}\n${versions}`
}

function fakeFactory(
  open: { id: string; title: string }[] = [],
  forbidden = false,
  answer: SignalAnswer = FILED,
) {
  const calls: Call[] = []
  const factory: Factory = {
    openIssues: () => open,
    issue: () => NOBODY,
    file: (repo, title, key, facts) => {
      if (forbidden) throw new Forbidden('lead token')
      calls.push({ verb: 'file', repo, key, facts })
      open.push({ id: 'issue_1', title })
      return 'issue_1'
    },
    amend: (id, facts) => {
      calls.push({ verb: 'amend', repo: id, facts })
    },
    signal: (repo, title, text) => {
      calls.push({ verb: 'signal', repo, title, text })
      return answer
    },
  }
  return { factory, calls }
}

/** A release whose range fixes a waiver or an ask; the waiver alone files nothing. */
const fixed = (version: string, id: number): Files => ({
  [`${PKG}/CHANGELOG.md`]: `# Changelog\n\n## [${version}]\n\n- Fixed. <!-- upstream: ${id} -->\n`,
})
/** A migration entry of `version` that matches every app with oxlint installed: what files at once. */
const row = (version: string): Files => ({
  [`${PKG}/migrations/areas/lint.json`]: JSON.stringify({
    schema: 1,
    area: 'lint',
    rows: [{ id: 'peer-oxlint', since: version, kind: 'replace', from: 'peer:oxlint' }],
  }),
})
const OXLINT: Files = { 'package.json': JSON.stringify({ devDependencies: { oxlint: '1.0.0' } }) }
const URGENT: Files = { ...BUTTON_CHANGE, ...fixed('3.1.0', 12), ...row('3.1.0') }
const waiting = (extra: Files = {}): App => ({
  code: "import { Button } from 'basalt-ui'\n// upstream:12, upstream:13\n",
  extra: { ...OXLINT, ...extra },
})

/** The lead's own token would turn every filing into a signal. */
function withoutLeadToken(): void {
  const saved = process.env.FACTORY_SESSION
  beforeEach(() => {
    delete process.env.FACTORY_SESSION
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.FACTORY_SESSION
    else process.env.FACTORY_SESSION = saved
  })
}

describe('weekly', () => {
  withoutLeadToken()
  const agentOnly = { [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }
  const askOfWeb = { ...NOBODY, title: 'Add a part', plan: 'web/p' }

  const outcome = (change: Files, app: App, issues: Record<number, IssueOrigin> = {}) => {
    const { factory, calls } = fakeFactory()
    const lines: string[] = []
    const options = world(change, { web: app })
    run({ ...options, dryRun: false }, { ...factory, ...knows(issues) }, (l) => lines.push(l))
    return { verbs: calls.map((c) => c.verb), lines: lines.join('\n') }
  }

  it.each([
    ['imports only', BUTTON_CHANGE, imports('Button'), 'imports'],
    ['the agent layer only', agentOnly, {}, 'agent layer'],
    ['only an own ask', fixed('3.1.0', 42), {}, 'own ask issue_42'],
    [
      'only a waiver the range fixes',
      fixed('3.1.0', 12),
      { code: '// upstream:12\n' },
      'waiver 12',
    ],
    [
      'a migration row before the range',
      { ...BUTTON_CHANGE, ...row('3.0.0') },
      waiting(),
      'imports',
    ],
  ])('files nothing for %s', (_, change, app, reason) => {
    const { verbs, lines } = outcome(change, app, { 42: askOfWeb })
    expect(verbs).toEqual([])
    expect(lines).toContain(`web (pins 3.0.0): weekly: ${reason}\n`)
    expect(lines).toContain('0 filed (migration), 1 left to the weekly bump')
  })

  it('waits for an ask fixed before the range', () => {
    const options = world({ ...BUTTON_CHANGE, ...fixed('3.1.0', 42) }, { web: imports('Button') })
    commit(
      options.repo,
      {
        [`${PKG}/package.json`]: manifest('3.2.0'),
        [`${PKG}/src/ui/button.tsx`]: 'export function Button() {\n  return 2\n}\n',
      },
      'v3.2.0',
    )
    const range = { ...options, from: 'v3.1.0', to: 'v3.2.0' }
    const web = verdictsOf(range, { 42: askOfWeb }).get('web')
    expect(web?.weekly).toBe('own ask issue_42, imports')
    expect(web?.matched.join()).toContain('issue_42')
  })

  it('files once for a matching migration row, with the ask and the waiver in its facts', () => {
    const { factory, calls } = fakeFactory()
    const lines: string[] = []
    const options = world({ ...URGENT, ...fixed('3.1.0', 42) }, { web: waiting() })
    run({ ...options, dryRun: false }, { ...factory, ...knows({ 42: askOfWeb }) }, (l) =>
      lines.push(l),
    )
    expect(calls.map((c) => c.verb)).toEqual(['file'])
    expect(calls[0]?.facts?.why).toContain('fixes its own asks: issue_42')
    expect(calls[0]?.facts?.change).toContain('migration row peer-oxlint')
    expect(lines).toContain('1 filed (migration), 0 left to the weekly bump')
  })

  it('amends on a second release with a matching row, and not on one without', () => {
    const { factory, calls } = fakeFactory()
    const options = world(URGENT, { web: waiting() })
    const release = (version: string, change: Files, from: string): void => {
      commit(options.repo, { [`${PKG}/package.json`]: manifest(version), ...change }, `v${version}`)
      run({ ...options, from, to: `v${version}`, dryRun: false }, factory, () => {})
    }
    run({ ...options, dryRun: false }, factory, () => {})
    release('3.2.0', row('3.2.0'), 'v3.1.0')
    release('3.3.0', { [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }, 'v3.2.0')
    expect(calls.map((c) => c.verb)).toEqual(['file', 'amend'])
  })

  it('waits for an app that has a row only since its pin', () => {
    const options = world(URGENT, { web: waiting() })
    commit(
      options.repo,
      { [`${PKG}/package.json`]: manifest('3.2.0'), ...fixed('3.2.0', 13) },
      'v3.2.0',
    )
    const web = verdictsOf({ ...options, from: 'v3.1.0', to: 'v3.2.0' }).get('web')
    expect(web?.weekly).toBe('waiver 13')
    expect(web?.facts?.change).toContain('migration row peer-oxlint')
  })
})

describe('filing', () => {
  const app = { web: waiting() }
  const silent = (): void => {}
  withoutLeadToken()

  it('files one Issue under the key of repo and version', () => {
    const { factory, calls } = fakeFactory()
    expect(run({ ...world(URGENT, app), dryRun: false }, factory, silent)).toBe(true)
    expect(calls.map((c) => [c.verb, c.repo, c.key])).toEqual([
      ['file', 'web', 'basalt-bump-web-3.1.0'],
    ])
    expect(calls[0]?.facts?.why).toContain('basalt-ui 3.1.0')
  })

  it('amends the open bump Issue instead of filing a second', () => {
    const { factory, calls } = fakeFactory([{ id: 'issue_7', title: TITLE }])
    run({ ...world(URGENT, app), dryRun: false }, factory, silent)
    expect(calls.map((c) => [c.verb, c.repo])).toEqual([['amend', 'issue_7']])
  })

  it('files a signal when the token may not file', () => {
    const { factory, calls } = fakeFactory([], true)
    expect(run({ ...world(URGENT, app), dryRun: false }, factory, silent)).toBe(true)
    expect(calls.map((c) => [c.verb, c.repo])).toEqual([['signal', 'web']])
  })

  it('files a signal per app, and no Issue, under a lead token', () => {
    process.env.FACTORY_SESSION = 'lead-7045-1'
    const { factory, calls } = fakeFactory([{ id: 'issue_7', title: TITLE }])
    const two = { web: waiting(), shop: waiting() }
    expect(run({ ...world(URGENT, two), dryRun: false }, factory, silent)).toBe(true)
    expect(calls.map((c) => [c.verb, c.repo])).toEqual([
      ['signal', 'shop'],
      ['signal', 'web'],
    ])
  })

  it.each([
    [150, 'migration row peer-dependency-000;'],
    [800, '800 items match this app'],
  ])('files a signal within the limit for %i matched migration rows', (count, said) => {
    const names = Array.from(
      { length: count },
      (_, i) => `dependency-${String(i).padStart(3, '0')}`,
    )
    const rows = names.map((name) => ({
      id: `peer-${name}`,
      since: '3.1.0',
      kind: 'replace',
      from: `peer:${name}`,
    }))
    const change = {
      ...fixed('3.1.0', 42),
      [`${PKG}/migrations/areas/lint.json`]: JSON.stringify({ schema: 1, area: 'lint', rows }),
    }
    const devDependencies = Object.fromEntries(names.map((name) => [name, '1.0.0']))
    const extra = { 'package.json': JSON.stringify({ devDependencies }, null, 2) }
    const ask = { ...NOBODY, title: 'Add a part', plan: 'web/p' }
    const { factory, calls } = fakeFactory([], true)
    const options = world(change, { web: { extra } })
    expect(run({ ...options, dryRun: false }, { ...factory, ...knows({ 42: ask }) }, silent)).toBe(
      true,
    )
    const facts = verdictsOf(options, { 42: ask }).get('web')?.facts
    expect(Object.values(facts ?? {}).join('\n').length).toBeGreaterThan(SIGNAL_LIMIT)
    const text = calls.find((call) => call.verb === 'signal')?.text ?? ''
    expect(text.length).toBeLessThanOrEqual(SIGNAL_LIMIT)
    expect(text).toContain(said)
    expect(text).toContain('use each, or give a one-line reason: issue_42 Add a part.')
    const commands = facts?.acceptance.match(/`[^`]*basalt-ui migrate[^`]*`/g) ?? []
    expect(commands).not.toEqual([])
    for (const command of commands) expect(text).toContain(command)
    expect(text).toContain('node_modules/.bin/basalt-ui migrate --from 3.0.0 --profile app`')
  })

  it('asks for sync and doctor only when a tracked install manifest exists', () => {
    const change = { ...URGENT, [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }
    const apps = {
      bare: waiting(),
      root: waiting({ '.basalt/manifest.json': '{}' }),
      nested: waiting({ 'apps/web/.basalt/manifest.json': '{"profile":"app"}' }),
    }
    const { factory, calls } = fakeFactory([], true)
    expect(run({ ...world(change, apps), dryRun: false }, factory, silent)).toBe(true)
    const bare = calls.find((call) => call.repo === 'bare')?.text ?? ''
    expect(bare).not.toContain('sync')
    expect(bare).not.toContain('doctor')
    expect(bare).toContain('2. Migrations')
    expect(bare).toContain('basalt-ui migrate --from 3.0.0 --profile app --check')
    for (const repo of ['root', 'nested']) {
      const text = calls.find((call) => call.repo === repo)?.text ?? ''
      expect(text).toContain('agent layer changed (needs sync)')
      expect(text).toContain(
        '2. basalt-ui sync in each install, then basalt-ui doctor until green.',
      )
      expect(text).toContain('basalt-ui doctor passes')
      expect(text).toContain('3. Migrations')
    }
  })

  it('files nothing on a dry run, and prints the verdict and the facts', () => {
    const { factory, calls } = fakeFactory()
    const lines: string[] = []
    const apps = { ...app, quiet: imports('useTheme') }
    run({ ...world(URGENT, apps), dryRun: true }, factory, (line) => lines.push(line))
    expect(calls).toEqual([])
    expect(lines.join('\n')).toContain('web (pins 3.0.0): relevant:')
    expect(lines.join('\n')).toContain('quiet (pins 3.0.0): not relevant:')
    expect(lines.join('\n')).toContain('"acceptance"')
  })

  it('covers the releases an app skipped, back to its pin', () => {
    const { repo, root } = world(URGENT, app)
    const rule = { [`${PKG}/agent/rules/basalt.md`]: 'a new rule\n' }
    commit(repo, { [`${PKG}/package.json`]: manifest('3.2.0'), ...rule }, 'v3.2.0')
    const verdicts = verdictsOf({ repo, root, from: 'v3.1.0', to: 'v3.2.0' })
    expect(verdicts.get('web')?.matched.join()).not.toContain('ui/button')
    expect(verdicts.get('web')?.facts?.why).toContain('ui/button')
    expect(verdicts.get('web')?.facts?.change).toContain('--from 3.0.0')
  })

  it('writes a migrate command that runs as written and passes on an app no row matches', () => {
    const options = world(URGENT, app)
    const acceptance = verdictsOf(options).get('web')?.facts?.acceptance ?? ''
    const [, dir = '', flags = ''] =
      /`cd (\S+) && node_modules\/\.bin\/basalt-ui migrate ([^`]+)`/.exec(acceptance) ?? []
    expect(flags).toBe('--from 3.0.0 --profile app --check')
    const cwd = join(options.root, 'web', dir)
    const report = spyOn(console, 'log').mockImplementation(() => {})
    try {
      expect(migrate(flags.split(' '), cwd, join(import.meta.dirname, '..', PKG))).toBe(0)
    } finally {
      report.mockRestore()
    }
  })

  it.each([
    ['.', ['apps/web']],
    ['apps/web', ['apps/web']],
  ])('runs migrate with the profile of the install at %s where the bin is', (install, dirs) => {
    const extra = { [join(install, '.basalt/manifest.json')]: '{"profile":"parts"}' }
    const options = world(BUTTON_CHANGE, { web: { ...imports('Button'), extra } })
    const acceptance = verdictsOf(options).get('web')?.facts?.acceptance ?? ''
    for (const dir of dirs) {
      expect(acceptance).toContain(
        `\`cd ${dir} && node_modules/.bin/basalt-ui migrate --from 3.0.0 --profile parts --check\``,
      )
    }
  })

  it.each([
    ['an install at the root', { '.basalt/manifest.json': '{"profile":"app"}' }],
    ['no install manifest', {}],
  ])('keeps migrate out of a package on another major, with %s', (_, installs) => {
    const pin = (version: string): string => `{"dependencies":{"basalt-ui":"${version}"}}`
    const extra = {
      ...installs,
      'package.json': pin('3.0.0'),
      'apps/old/package.json': pin('2.29.0'),
    }
    const options = world(BUTTON_CHANGE, { web: { ...imports('Button'), extra } })
    const acceptance = verdictsOf(options).get('web')?.facts?.acceptance ?? ''
    expect(acceptance).toContain('`cd apps/web && node_modules/.bin/basalt-ui migrate')
    expect(acceptance).not.toContain('`node_modules/.bin/basalt-ui migrate')
  })

  it('reads a merge into an open Issue as done', () => {
    const { factory } = fakeFactory([], true, {
      outcome: 'amended',
      detail: 'repeat',
      issue: 'issue_12',
      reason: null,
    })
    const lines: string[] = []
    const done = run({ ...world(URGENT, app), dryRun: false }, factory, (l) => lines.push(l))
    expect(done).toBe(true)
    expect(lines).toContain('  signal merged into open issue_12 (repeat)')
  })

  it.each([
    ['dropped', 'repeat', 'it repeats issue_4862, closed within the window'],
    ['held', 'new', 'waits for promotion'],
  ])('prints a FAIL line and exits 1 when intake answers %s', (outcome, detail, reason) => {
    const { factory } = fakeFactory([], true, { outcome, detail, issue: null, reason })
    const lines: string[] = []
    const done = run({ ...world(URGENT, app), dryRun: false }, factory, (l) => lines.push(l))
    expect(done).toBe(false)
    const fail = lines.find((l) => l.startsWith('FAIL web: not filed:'))
    expect(fail).toContain(reason)
  })

  it('names the rerun on a drop', () => {
    const { factory } = fakeFactory([], true, {
      outcome: 'dropped',
      detail: 'repeat',
      issue: null,
      reason: 'it repeats issue_4862',
    })
    const lines: string[] = []
    run({ ...world(URGENT, app), dryRun: false }, factory, (l) => lines.push(l))
    expect(lines).toContain(
      'FAIL web: not filed: intake dropped the signal: it repeats issue_4862; rerun: bun scripts/bump-issues.ts --from v3.0.0 --to v3.1.0',
    )
  })

  it('gives each release its own signal, so intake never folds one into the last', () => {
    const { factory, calls } = fakeFactory([], true)
    const options = world(URGENT, app)
    run({ ...options, dryRun: false }, factory, silent)
    const next = { ...fixed('3.2.0', 13), ...row('3.2.0') }
    commit(options.repo, { [`${PKG}/package.json`]: manifest('3.2.0'), ...next }, 'v3.2.0')
    run({ ...options, from: 'v3.1.0', to: 'v3.2.0', dryRun: false }, factory, silent)
    const titles = calls.filter((c) => c.verb === 'signal').map((c) => c.title ?? '')
    expect(titles).toEqual(['basalt-ui 3.1.0', 'basalt-ui 3.2.0'])
    expect(signalTitle('3.70.0')).toBe('basalt-ui 3.70.0')
    expect(new Set(titles.map(intakeKey)).size).toBe(2)
  })
})
