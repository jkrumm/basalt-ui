import { describe, expect, test } from 'bun:test'
import { isAlwaysOn, parsePick, pathArgs, pickArgs, selectUnit } from './unit-select'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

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
const pick = (changed: string[]) => selectUnit({ changed, tests, read })

describe('isAlwaysOn', () => {
  test('the cross-cutting locations are always on, a src folder and the apps are not', () => {
    expect(isAlwaysOn('tests/surfaces-coverage.test.ts')).toBe(true)
    expect(isAlwaysOn('scripts/release.test.ts')).toBe(true)
    expect(isAlwaysOn('packages/basalt-ui/scripts/gen-llms.test.ts')).toBe(true)
    expect(isAlwaysOn('packages/basalt-ui/scripts/gen-llms.test.ts', false)).toBe(false)
    expect(isAlwaysOn('packages/basalt-ui/tests/drift.test.ts')).toBe(true)
    expect(isAlwaysOn(S + '/styles.floor.test.ts')).toBe(true)
    expect(isAlwaysOn(S + '/ui/button.test.tsx')).toBe(false)
    expect(isAlwaysOn('tests/oxlint-preset-smoke.test.ts')).toBe(false)
    expect(isAlwaysOn('packages/basalt-ui/scripts/gen-docs.test.ts')).toBe(false)
    expect(isAlwaysOn('packages/basalt-ui/tests/cli/hook.test.ts')).toBe(false)
    expect(isAlwaysOn('apps/playground/src/budget.test.ts')).toBe(false)
  })
})

describe('selectUnit', () => {
  test('a src change keeps the always-on set and leaves the folder tests to bun --changed', () => {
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
    const pickAll = (changed: string[]) => selectUnit({ changed, tests: all, read })
    expect(pickAll(['packages/basalt-ui/test/fixtures/hook/a.json']).always).toContain(hook)
    expect(pickAll([S + '/cli/doctor.ts']).always).toContain(hook)
    expect(pickAll([S + '/ui/button.tsx']).always).not.toContain(hook)
    texts.delete(hook)
  })

  test('a package change runs the apps tests, which import the package through dist; a docs change does not', () => {
    const apps = 'apps/playground/src/budget.test.ts'
    expect(pick([S + '/ui/button.tsx']).always).toContain(apps)
    expect(pick(['packages/basalt-ui/agent/rules/x.md']).always).toContain(apps)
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

  test('a source change runs the byte tests, which build their own probe; a docs or test change does not', () => {
    const bytes = [S + '/charts/core/bytes.test.ts', S + '/charts/parts/sparkline.bytes.test.ts']
    const pickBytes = (changed: string[]) =>
      selectUnit({ changed, tests: [...tests, ...bytes], read }).always
    expect(pickBytes([S + '/core/format.ts'])).toEqual(expect.arrayContaining(bytes))
    for (const file of ['docs/v3/x.md', S + '/core/format.test.ts'])
      for (const test of bytes) expect(pickBytes([file])).not.toContain(test)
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
      'package.json',
      'packages/basalt-ui/package.json',
      'bunfig.toml',
      'tsconfig.base.json',
      'tests/setup/dom.ts',
      'scripts/unit-test.ts',
    ]) {
      expect(pick([S + '/ui/button.tsx', file]).mode).toBe('all')
    }
  })

  test('a docs-only change still selects the always-on set', () => {
    expect(pick(['docs/v3/x.md']).always).toContain('tests/agent-doc-drift.test.ts')
  })
})

describe('the eject lint test', () => {
  const eject = S + '/cli/eject/eject.lint.test.ts'
  const root = new URL('..', import.meta.url).pathname
  const text = readFileSync(root + eject, 'utf8')

  test('runs when a primitive or its guard changes: its spawned CLI reads them, no import does', () => {
    for (const file of [S + '/ui/meter.tsx', S + '/ui/meter.guard.ts']) {
      const { always } = selectUnit({
        changed: [file],
        tests: [...tests, eject],
        read: (test) => (test === eject ? text : read(test)),
      })
      expect(always, file).toContain(eject)
    }
  })
})

describe('the site classes test', () => {
  const siteClasses = S + '/lint/generated/site-classes.test.ts'
  const root = new URL('..', import.meta.url).pathname
  const text = readFileSync(root + siteClasses, 'utf8')

  test('runs when static.css changes: its generator reads the sheet, no import does', () => {
    const { always } = selectUnit({
      changed: [S + '/css/static.css'],
      tests: [...tests, siteClasses],
      read: (test) => (test === siteClasses ? text : read(test)),
    })
    expect(always).toContain(siteClasses)
  })
})

describe('the surface tests', () => {
  const surfaceTests = [
    ...tests,
    'packages/basalt-ui/scripts/gen-llms.test.ts',
    'packages/basalt-ui/scripts/gen-llms-assert.test.ts',
    'packages/basalt-ui/scripts/migrating-imports.test.ts',
  ]
  const SURFACE_TESTS = [
    'packages/basalt-ui/scripts/gen-llms.test.ts',
    'packages/basalt-ui/scripts/gen-llms-assert.test.ts',
    'packages/basalt-ui/scripts/migrating-imports.test.ts',
    'tests/agent-doc-drift.test.ts',
  ]
  const pickSurface = (changed: string[], exportsChanged: boolean) =>
    selectUnit({ changed, tests: surfaceTests, read, exportsChanged })

  test('are always on when nothing says the surface is unchanged', () => {
    for (const test of SURFACE_TESTS) expect(isAlwaysOn(test)).toBe(true)
    expect(pickSurface([S + '/ui/button.tsx'], true).always).toEqual(
      expect.arrayContaining(SURFACE_TESTS),
    )
    const unknown = selectUnit({ changed: [S + '/ui/button.tsx'], tests: surfaceTests, read })
    expect(unknown.always).toEqual(expect.arrayContaining(SURFACE_TESTS))
  })

  test('stay off for a change that touches no export and no document', () => {
    for (const test of SURFACE_TESTS) expect(isAlwaysOn(test, false)).toBe(false)
    const { always, reasons } = pickSurface([S + '/ui/button.tsx', S + '/ui/button.css'], false)
    for (const test of SURFACE_TESTS) expect(always).not.toContain(test)
    // the rest of the always-on set stays
    expect(always).toContain('tests/oxlint-preset-sync.test.ts')
    expect(always).toContain('packages/basalt-ui/tests/drift.test.ts')
    expect(reasons[0]).toContain('the surface tests: no export or surface input changed')
  })

  test('come back one by one for the documents they read', () => {
    const picked = (file: string) => {
      const { always } = pickSurface([file], false)
      return SURFACE_TESTS.filter((t) => always.includes(t))
    }
    const drift = 'tests/agent-doc-drift.test.ts'
    for (const file of [
      'README.md',
      'docs/v3/x.md',
      'packages/basalt-ui/docs/code-block.md',
      'packages/basalt-ui/agent/rules/basalt-ui.md',
    ]) {
      expect(picked(file), file).toEqual([drift])
    }
    expect(picked('packages/basalt-ui/MIGRATING.md')).toEqual([
      'packages/basalt-ui/scripts/migrating-imports.test.ts',
      drift,
    ])
  })

  test('come back for llms.txt, a script, the agent layer, the CLI or an export line', () => {
    for (const file of [
      'packages/basalt-ui/llms.txt',
      'packages/basalt-ui/agent/rules/x.json',
      'packages/basalt-ui/scripts/export-surface/charts.json',
      'packages/basalt-ui/scripts/gen-llms.ts',
      S + '/surfaces.ts',
      S + '/cli/migrate/index.ts',
    ]) {
      expect(pickSurface([file], false).always, file).toEqual(expect.arrayContaining(SURFACE_TESTS))
    }
  })

  test('are still picked by a changed file name', () => {
    texts.set('packages/basalt-ui/scripts/gen-llms.test.ts', "join(dir, 'heatmap.tsx')")
    const { always, reasons } = pickSurface([S + '/charts/parts/heatmap.tsx'], false)
    expect(always).toContain('packages/basalt-ui/scripts/gen-llms.test.ts')
    expect(reasons.join('\n')).toContain('gen-llms.test.ts  <- names')
    texts.delete('packages/basalt-ui/scripts/gen-llms.test.ts')
  })
})

describe('the pick carried into the slot', () => {
  test('reads back what it wrote', () => {
    const pick = { mergeBase: 'abc123', always: ['tests/a.test.ts', 'scripts/b.test.ts'] }
    expect(parsePick(pickArgs(pick))).toEqual(pick)
    expect(parsePick([...pickArgs(pick), '--keep-going'])).toEqual(pick)
  })

  test('a pick with no always-on file stays a pick', () => {
    expect(parsePick(pickArgs({ mergeBase: 'abc123', always: [] }))).toEqual({
      mergeBase: 'abc123',
      always: [],
    })
  })

  test('the whole suite carries no argument', () => {
    expect(pickArgs(null)).toEqual([])
    expect(parsePick([])).toBeNull()
  })

  test('a carried pick names no path, so it narrows no run', () => {
    const carried = pickArgs({ mergeBase: 'abc123', always: ['tests/a.test.ts'] })
    expect(pathArgs(carried)).toEqual([])
    expect(pathArgs(['--keep-going', ...carried])).toEqual([])
    expect(pathArgs(['packages/basalt-ui', '--changed', '--base', 'origin/master'])).toEqual([
      'packages/basalt-ui',
    ])
    expect(pathArgs(['scripts', ...carried, '--keep-going'])).toEqual(['scripts'])
  })

  test('--since without a commit is refused', () => {
    expect(() => parsePick(['--since'])).toThrow('needs a commit')
    expect(() => parsePick(['--since', '--keep-going'])).toThrow('needs a commit')
  })
})

test("--pick prints the run's arguments and starts no test process", () => {
  const root = new URL('..', import.meta.url).pathname
  const out = spawnSync(
    process.execPath,
    ['scripts/unit-test.ts', '--changed', '--base', 'HEAD', '--pick'],
    { cwd: root, encoding: 'utf8', timeout: 25_000 },
  )
  expect(out.status).toBe(0)
  const lines = out.stdout.trimEnd().split('\n')
  expect(lines).toHaveLength(1)
  const words = (lines[0] ?? '').split(' ').filter(Boolean)
  // a tree whose uncommitted change reaches every test picks the whole suite: no argument
  expect(pickArgs(parsePick(words))).toEqual(words)
})

test('the run in the slot takes the carried pick and runs it', () => {
  const root = new URL('..', import.meta.url).pathname
  // the path narrows the run to one file that is not this one, so the run never starts itself
  const file = 'scripts/unit-order.test.ts'
  const out = spawnSync(
    process.execPath,
    ['scripts/unit-test.ts', file, ...pickArgs({ mergeBase: 'HEAD', always: [file] })],
    { cwd: root, encoding: 'utf8', timeout: 25_000 },
  )
  expect(out.stderr).not.toContain('no unit test file under')
  expect(out.status).toBe(0)
  expect(out.stdout).toContain('1 files in 1 bun test processes')
})
