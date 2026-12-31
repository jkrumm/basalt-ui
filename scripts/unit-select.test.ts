import { afterAll, describe, expect, test } from 'bun:test'
import {
  choose,
  isAlwaysOn,
  manifestFields,
  parsePick,
  pathArgs,
  pickArgs,
  pickUnit,
  selectUnit,
} from './unit-select'
import { prove, snapshot, writePending } from './unit-proof'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const S = 'packages/basalt-ui/src'
const tests = [
  'tests/oxlint-preset-sync.test.ts',
  'tests/agent-doc-drift.test.ts',
  'packages/basalt-ui/scripts/check-coverage.test.ts',
  'packages/basalt-ui/tests/drift.test.ts',
  'scripts/merge-guard.test.ts',
  S + '/styles.floor.test.ts',
  S + '/charts/dim-floor.test.ts',
  S + '/ui/button.test.tsx',
  'apps/playground/src/budget.test.ts',
  'apps/expression/src/scenarios/scenarios.test.ts',
]
const texts = new Map<string, string>([
  [S + '/charts/dim-floor.test.ts', "readFileSync(join(dir, 'heatmap.tsx'))"],
  [S + '/ui/button.test.tsx', "import { Button } from './button'"],
  ['apps/playground/src/budget.test.ts', "readdirSync('routes')"],
])
const read = (test: string) => texts.get(test) ?? ''
const fields = () => ['scripts']
const pick = (changed: string[]) => selectUnit({ changed, tests, read, fields })

describe('isAlwaysOn', () => {
  test('the cross-cutting locations are always on, a src folder and the apps are not', () => {
    expect(isAlwaysOn('tests/agent-doc-drift.test.ts')).toBe(true)
    expect(isAlwaysOn('scripts/merge-guard.test.ts')).toBe(true)
    expect(isAlwaysOn('packages/basalt-ui/scripts/check-coverage.test.ts')).toBe(true)
    expect(isAlwaysOn('packages/basalt-ui/tests/drift.test.ts')).toBe(true)
    expect(isAlwaysOn(S + '/styles.floor.test.ts')).toBe(true)
    expect(isAlwaysOn(S + '/ui/button.test.tsx')).toBe(false)
    expect(isAlwaysOn('tests/oxlint-preset-smoke.test.ts')).toBe(false)
    expect(isAlwaysOn('scripts/release.test.ts')).toBe(false)
    expect(isAlwaysOn('scripts/unit-select.test.ts')).toBe(false)
    expect(isAlwaysOn('scripts/unit-select.real.test.ts')).toBe(true)
    expect(isAlwaysOn('scripts/bump-issues.test.ts')).toBe(false)
    expect(isAlwaysOn('packages/basalt-ui/scripts/release-migrating.test.ts')).toBe(false)
    expect(isAlwaysOn('packages/basalt-ui/tests/cli/hook.test.ts')).toBe(false)
    expect(isAlwaysOn('apps/playground/src/budget.test.ts')).toBe(false)
  })
})

describe('selectUnit', () => {
  test('a src change keeps the always-on set and leaves the folder tests to the import graph', () => {
    const { mode, always } = pick([S + '/ui/button.tsx'])
    expect(mode).toBe('changed')
    expect(always).toEqual([
      'apps/expression/src/scenarios/scenarios.test.ts',
      'apps/playground/src/budget.test.ts',
      'packages/basalt-ui/scripts/check-coverage.test.ts',
      S + '/styles.floor.test.ts',
      'packages/basalt-ui/tests/drift.test.ts',
      'scripts/merge-guard.test.ts',
      'tests/agent-doc-drift.test.ts',
      'tests/oxlint-preset-sync.test.ts',
    ])
  })

  test('a test that names a changed file by its file name joins the always-on set', () => {
    const { always, reasons } = pick([S + '/charts/parts/heatmap.tsx'])
    expect(always).toContain(S + '/charts/dim-floor.test.ts')
    expect(reasons.join('\n')).toContain(
      'dim-floor.test.ts  <- names ' + S + '/charts/parts/heatmap.tsx',
    )
  })

  test('a test that names the folder of a changed file joins it, a file elsewhere does not', () => {
    const hook = 'packages/basalt-ui/tests/cli/hook.test.ts'
    texts.set(hook, "join(PKG, 'test/fixtures/hook'); join(PKG, 'src/cli/index.ts')")
    const all = [...tests, hook]
    const pickAll = (changed: string[]) => selectUnit({ changed, tests: all, read, fields })
    expect(pickAll(['packages/basalt-ui/test/fixtures/hook/a.json']).always).toContain(hook)
    expect(pickAll([S + '/cli/doctor.ts']).always).toContain(hook)
    expect(pickAll([S + '/ui/button.tsx']).always).not.toContain(hook)
    texts.delete(hook)
  })

  test('a package change runs the apps tests, which import the package through dist; a docs change does not', () => {
    const apps = 'apps/playground/src/budget.test.ts'
    expect(pick([S + '/ui/button.tsx']).always).toContain(apps)
    expect(pick(['packages/basalt-ui/agent/templates/x.tpl']).always).toContain(apps)
    expect(pick(['docs/v3/x.md']).always).not.toContain(apps)
    expect(pick([S + '/ui/button.test.tsx']).always).not.toContain(apps)
  })

  test("the expression app's tests follow the same rule as the playground's", () => {
    const expression = 'apps/expression/src/scenarios/scenarios.test.ts'
    expect(isAlwaysOn(expression)).toBe(false)
    expect(pick([S + '/ui/button.tsx']).always).toContain(expression)
    // a change under apps/expression alone is bun's own --changed graph: no always-on file is added for it
    expect(pick(['apps/expression/src/scenarios/expr/n04/fixture.ts']).always).not.toContain(
      expression,
    )
  })

  test('a package change runs the src tests that list a directory; a docs change does not', () => {
    const sweep = S + '/core/messages/messages.coverage.test.ts'
    const pickSweep = (changed: string[]) => selectUnit({ changed, tests: [...tests, sweep], read })
    for (const listing of ['readdirSync(SRC)', 'new Bun.Glob(pattern)', "globSync('**/*.ts')"]) {
      texts.set(sweep, listing)
      expect(pickSweep([S + '/cards/row-list.tsx']).always).toContain(sweep)
      expect(pickSweep(['docs/v3/x.md']).always).not.toContain(sweep)
    }
    texts.delete(sweep)
  })

  test('film, shot and init list only directories they wrote: the listing picks none of them', () => {
    const [film, shot, init] = ['shot/film', 'shot/shot', 'init/init'].map(
      (name) => S + '/cli/' + name + '.test.ts',
    ) as [string, string, string]
    const pickOwn = (file: string) =>
      selectUnit({
        changed: [file],
        tests: [...tests, film, shot, init],
        read: (test) => (test.startsWith(S + '/cli/') ? 'readdirSync(dir)' : read(test)),
        fields,
      }).always.filter((test) => test.startsWith(S + '/cli/'))
    expect(pickOwn(S + '/ui/button.tsx')).toEqual([])
    // what init copies or reads by path, which no import shows
    for (const file of [
      'packages/basalt-ui/agent/rules/basalt-ui.md',
      'packages/basalt-ui/configs/oxfmt.json',
      'packages/basalt-ui/tests/fixtures/stock/create-vite-react-ts/index.html',
      'packages/basalt-ui/package.json',
      'apps/playground/package.json',
      S + '/css/tokens.css',
      S + '/cli/init/index.ts',
    ])
      expect(pickOwn(file), file).toEqual([init])
    // detect.ts is not imported by film: a change of the shot code picks both all the same
    expect(pickOwn(S + '/cli/shot/detect.ts')).toEqual([init, film, shot])
  })

  test('a source change runs the byte tests, which build their own probe; a docs or test change does not', () => {
    const bytes = [
      S + '/table/core/features.bytes.test.ts',
      S + '/charts/parts/sparkline.bytes.test.ts',
    ]
    const pickBytes = (changed: string[]) =>
      selectUnit({ changed, tests: [...tests, ...bytes], read }).always
    expect(pickBytes([S + '/core/format.ts'])).toEqual(expect.arrayContaining(bytes))
    for (const file of ['docs/v3/x.md', S + '/core/format.test.ts'])
      for (const test of bytes) expect(pickBytes([file])).not.toContain(test)
  })

  test("the selection's own test names files as examples: none of them picks it", () => {
    const own = 'scripts/unit-select.test.ts'
    const pickOwn = (file: string) =>
      selectUnit({ changed: [file], tests: [...tests, own], read: () => file, fields })
    expect(pickOwn(S + '/ui/button.tsx').always).not.toContain(own)
    // its modules select the whole suite
    expect(pickOwn('scripts/unit-select.ts').mode).toBe('all')
  })

  test('a short or index file name names nothing', () => {
    expect(pick([S + '/ui/index.ts', S + '/ui/a.ts']).always).not.toContain(
      S + '/charts/dim-floor.test.ts',
    )
    expect(pick([S + '/ui/button.tsx']).always).not.toContain(S + '/ui/button.test.tsx')
  })

  test('a changed test file adds nothing of its own: bun --changed runs it', () => {
    expect(pick([S + '/ui/button.test.tsx']).always).not.toContain(S + '/ui/button.test.tsx')
  })

  test('a change the graph cannot place selects the whole suite', () => {
    for (const file of [
      'bun.lock',
      'bunfig.toml',
      'tsconfig.base.json',
      'tests/setup/dom.ts',
      'scripts/unit-test.ts',
    ]) {
      expect(pick([S + '/ui/button.tsx', file]).mode).toBe('all')
    }
  })

  test('a script-only package.json edit is no whole-suite run', () => {
    for (const file of ['package.json', 'packages/basalt-ui/package.json']) {
      expect(pick([file]).mode).toBe('changed')
    }
  })

  test('a dependency or package manager edit selects the whole suite, as does a new manifest', () => {
    const of = (differ: string[] | null) =>
      selectUnit({ changed: ['package.json'], tests, read, fields: () => differ })
    for (const field of [
      'dependencies',
      'devDependencies',
      'peerDependencies',
      'overrides',
      'packageManager',
    ]) {
      expect(of(['scripts', field]).mode, field).toBe('all')
    }
    expect(of(null).mode).toBe('all')
  })

  test('an exports edit is a surface change: apps, byte and sweeping tests run', () => {
    const bytes = S + '/table/bytes.test.ts'
    const all = [...tests, bytes]
    const of = (field: string) =>
      selectUnit({ changed: ['apps/x/package.json'], tests: all, read, fields: () => [field] })
    expect(of('exports').always).toContain(bytes)
    expect(of('exports').always).toContain('apps/playground/src/budget.test.ts')
    expect(of('scripts').always).not.toContain(bytes)
    expect(of('scripts').always).not.toContain('apps/playground/src/budget.test.ts')
  })

  test('manifestFields names the changed fields, and null for a missing or broken manifest', () => {
    const before = '{"name":"a","scripts":{"t":"1"},"dependencies":{"x":"1"}}'
    expect(manifestFields(before, before)).toEqual([])
    expect(
      manifestFields(before, '{"name":"a","scripts":{"t":"2"},"dependencies":{"x":"1"}}'),
    ).toEqual(['scripts'])
    expect(manifestFields(before, '{"name":"a"}')).toEqual(['scripts', 'dependencies'])
    expect(manifestFields(null, before)).toBeNull()
    expect(manifestFields(before, '{')).toBeNull()
  })

  test('a docs-only change still selects the always-on set', () => {
    expect(pick(['docs/v3/x.md']).always).toContain('tests/agent-doc-drift.test.ts')
  })
})

describe('a change of the preload', () => {
  test.each(['lingui-preload.ts', 'lingui-bun.ts'])('%s selects the whole suite', (name) => {
    const { mode } = selectUnit({
      changed: ['apps/playground/scripts/' + name],
      tests: [],
      read: () => '',
      fields: () => null,
    })
    expect(mode).toBe('all')
  })
})

describe('what is no change of the package', () => {
  const bytes = S + '/table/bytes.test.ts'
  const apps = 'apps/playground/src/budget.test.ts'
  const release = 'scripts/release.test.ts'
  texts.set(release, "join(PKG, '.changes/unreleased')")
  const all = [...tests, bytes, release]
  const of = (file: string) => selectUnit({ changed: [file], tests: all, read, fields }).always

  test('a changie fragment, a budget raise and Markdown', () => {
    for (const file of [
      'packages/basalt-ui/.changes/unreleased/Fixed-1.yaml',
      'packages/basalt-ui/scripts/check-budgets/raises/cli-lines/issue-1.json',
      S + '/ui/notes.md',
    ]) {
      expect(of(file), file).not.toContain(apps)
      expect(of(file), file).not.toContain(bytes)
    }
    // a fragment names nothing either: its folder alone pulled in the release script's tests
    expect(of('packages/basalt-ui/.changes/unreleased/Fixed-1.yaml')).not.toContain(release)
  })

  test('a file name several files have matches by its last two segments', () => {
    const reader = S + '/charts/manifest.test.ts'
    texts.set(reader, "read('agent/manifest.json')")
    const pickRepeated = (file: string) =>
      selectUnit({
        changed: [file],
        tests: [...tests, reader],
        read,
        fields,
        repeated: new Set(['manifest.json']),
      }).always
    expect(pickRepeated('apps/x/agent/manifest.json')).toContain(reader)
    expect(pickRepeated('apps/x/other/manifest.json')).not.toContain(reader)
    texts.delete(reader)
  })
})

describe('choose', () => {
  const diff = (mode: 'all' | 'changed', ...files: string[]) => ({
    mode,
    tests: files,
    reasons: [],
  })

  test('the diff to the proof is taken when proof and diff cover the merge base selection', () => {
    const chosen = choose(diff('changed', 'a', 'b'), diff('changed', 'b'), ['a'])
    expect(chosen).toMatchObject({ incremental: true, proved: ['a', 'b'] })
    expect(chosen.run.tests).toEqual(['b'])
  })

  test('a test neither proved nor selected from the proof keeps the merge base selection', () => {
    expect(choose(diff('changed', 'a', 'c'), diff('changed', 'b'), ['a']).incremental).toBe(false)
    expect(choose(diff('changed', 'a'), diff('all', 'a'), ['a']).incremental).toBe(false)
    expect(choose(diff('changed', 'a'), null, ['a']).incremental).toBe(false)
  })
})

describe('the pick against the last green run', () => {
  const root = mkdtempSync(join(tmpdir(), 'unit-pick-'))
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  const git = (...args: string[]) => {
    const r = spawnSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
      cwd: root,
      encoding: 'utf8',
    })
    expect(r.status, r.stderr).toBe(0)
  }
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), text)
  }
  const commit = () => {
    git('add', '-A')
    git('commit', '-qm', 'x')
  }
  const names = ['one', 'two', 'far']
  const all = names.map((name) => S + `/${name}/${name}.test.ts`)
  const [one, two, far] = all as [string, string, string]
  const run = () => pickUnit(root, 'master', all)
  const green = () => {
    writePending(root, run().pending)
    prove(root)
  }

  put('packages/basalt-ui/package.json', '{"exports":{}}')
  for (const name of names) {
    put(S + `/${name}/${name}.ts`, 'export const value = 1')
    put(S + `/${name}/${name}.test.ts`, `import { value } from './${name}'`)
  }
  git('init', '-qb', 'master')
  commit()
  git('switch', '-qc', 'work')
  put(S + '/one/one.ts', 'export const value = 2')
  commit()

  test('without a proof the merge base decides, and a run that was not proved leaves none', () => {
    expect(run().pick?.tests).toEqual([one])
    writePending(root, run().pending)
    // red: nothing promotes the pending pick
    put(S + '/two/two.ts', 'export const value = 2')
    expect(run().pick?.tests).toEqual([one, two])
  }, 60_000)

  test('after a green run only what changed since is picked', () => {
    green()
    expect(run().pick?.tests).toEqual([])
    put(S + '/two/two.ts', 'export const value = 3')
    expect(run().pick?.tests).toEqual([two])
  }, 60_000)

  test('a rebase that brings foreign changes selects for those too', () => {
    commit()
    green()
    git('switch', '-q', 'master')
    put(S + '/far/far.ts', 'export const value = 2')
    commit()
    git('switch', '-q', 'work')
    git('rebase', '-q', 'master')
    expect(run().pick?.tests).toEqual([far])
  }, 60_000)

  test('a removed file picks the test whose import of it now resolves to nothing', () => {
    green()
    rmSync(join(root, S + '/one/one.ts'))
    expect(run().pick?.tests).toEqual([one])
  }, 60_000)
})

describe('the pick carried into the slot', () => {
  test('reads back what it wrote', () => {
    const pick = { tests: ['tests/a.test.ts', 'scripts/b.test.ts'] }
    expect(parsePick(pickArgs(pick))).toEqual(pick)
    expect(parsePick([...pickArgs(pick), '--keep-going'])).toEqual(pick)
  })

  test('a pick of no file stays a pick', () => {
    expect(parsePick(pickArgs({ tests: [] }))).toEqual({ tests: [] })
  })

  test('the whole suite carries no argument', () => {
    expect(pickArgs(null)).toEqual([])
    expect(parsePick([])).toBeNull()
  })

  test('a carried pick names no path, so it narrows no run', () => {
    const carried = pickArgs({ tests: ['tests/a.test.ts'] })
    expect(pathArgs(carried)).toEqual([])
    expect(pathArgs(['--keep-going', ...carried])).toEqual([])
    expect(pathArgs(['packages/basalt-ui', '--changed', '--base', 'origin/master'])).toEqual([
      'packages/basalt-ui',
    ])
    expect(pathArgs(['scripts', ...carried, '--keep-going'])).toEqual(['scripts'])
  })
})

test("--pick prints the run's arguments and starts no test process", () => {
  const root = new URL('..', import.meta.url).pathname
  // the path narrows the pick to one file: over the whole tree it reads every test's imports, which a step host
  // does through a FUSE mount, past 55 s on a loaded one
  const out = spawnSync(
    process.execPath,
    ['scripts/unit-test.ts', 'scripts/unit-order.test.ts', '--changed', '--base', 'HEAD', '--pick'],
    { cwd: root, encoding: 'utf8', timeout: 55_000 },
  )
  expect(out.status, out.stderr).toBe(0)
  // without --record the test's pick leaves the running check's pending proof alone
  const lines = out.stdout.trimEnd().split('\n')
  expect(lines).toHaveLength(1)
  const words = (lines[0] ?? '').split(' ').filter(Boolean)
  // a tree whose uncommitted change reaches every test picks the whole suite: no argument
  expect(pickArgs(parsePick(words))).toEqual(words)
}, 60_000)

test('the run in the slot takes the carried pick and runs it', () => {
  const root = new URL('..', import.meta.url).pathname
  // the path narrows the run to one file that is not this one, so the run never starts itself
  const file = 'scripts/unit-order.test.ts'
  const out = spawnSync(
    process.execPath,
    ['scripts/unit-test.ts', file, ...pickArgs({ tests: [file] })],
    { cwd: root, encoding: 'utf8', timeout: 25_000 },
  )
  expect(out.stderr).not.toContain('no unit test file under')
  expect(out.status).toBe(0)
  expect(out.stdout).toContain('1 files in 1 bun test processes')
}, 60_000)

describe('the snapshot of a rewrite in the same timestamp tick', () => {
  const root = mkdtempSync(join(tmpdir(), 'unit-snap-'))
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  test('a same-size rewrite in the tick of the recorded entry still changes the tree', () => {
    const git = (...args: string[]) => {
      const r = spawnSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
        cwd: root,
        encoding: 'utf8',
      })
      expect(r.status, r.stderr || String(r.error ?? r.signal)).toBe(0)
    }
    const file = join(root, S, 'two.ts')
    // one timestamp tick, as a coarse clock gives: the entry, the index and the rewrite share its mtime
    const tick = new Date(2020, 0, 1)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, 'export const value = 1')
    utimesSync(file, tick, tick)
    git('init', '-qb', 'master')
    git('config', 'core.trustctime', 'false')
    git('add', '-A')
    git('commit', '-qm', 'x')
    utimesSync(join(root, '.git', 'index'), tick, tick)
    const first = snapshot(root)
    writeFileSync(file, 'export const value = 2')
    utimesSync(file, tick, tick)
    expect(snapshot(root)).not.toBe(first)
  }, 60_000)
})
