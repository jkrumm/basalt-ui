import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { SMOKE, carries, fixtureImports, selectLayout, words } from './layout-select'

const L = 'packages/basalt-ui/tests/layout'
const SRC = 'packages/basalt-ui/src'
const tests = [
  ...SMOKE,
  'event-list',
  'charts',
  'charts-w38-legend',
  'meter-marks',
  'ui-choice',
  'ui-select',
  'shell-chrome',
].map((n) => `${L}/${n}.layout.test.ts`)
const names = (files: string[]) =>
  files.map((f) => f.split('/').pop()?.replace('.layout.test.ts', ''))

describe('SMOKE', () => {
  test('every SMOKE name is a layout test file, so pick() never skips one silently', () => {
    const missing = SMOKE.filter((name) => !existsSync(join(L, `${name}.layout.test.ts`)))
    expect(missing).toEqual([])
  })
})

describe('words and carries', () => {
  test('PascalCase, kebab and plurals reduce to the same words', () => {
    expect(words('EventList.tsx')).toEqual(['event', 'list'])
    expect(words('event-list')).toEqual(['event', 'list'])
    expect(words('charts')).toEqual(['chart'])
    expect(words('class')).toEqual(['class'])
  })

  test('a key matches whole words in order, never a fragment', () => {
    expect(carries('event-list-w44', ['event', 'list'])).toBe(true)
    expect(carries('charts-w38-legend', ['chart'])).toBe(true)
    expect(carries('ui-select', ['select'])).toBe(true)
    expect(carries('selection', ['select'])).toBe(false)
    expect(carries('list-event', ['event', 'list'])).toBe(false)
  })
})

describe('selectLayout', () => {
  test('a docs, script, unit-test or CLI change selects nothing', () => {
    const changed = [
      'docs/v3/issues/1.md',
      'scripts/merge-guard.ts',
      `${SRC}/charts/Meter.test.tsx`,
      `${SRC}/cli/init.ts`,
      `${SRC}/lint/rules.ts`,
      'packages/basalt-ui/docs/x.md',
    ]
    expect(selectLayout({ changed, tests }).files).toEqual([])
  })

  test("a change under an app (the playground's or the expression app's scenarios) selects nothing", () => {
    const changed = [
      'apps/expression/src/scenarios/expr/n04/fixture.ts',
      'apps/expression/src/routes/__root.tsx',
      'apps/playground/src/routes/table.tsx',
    ]
    expect(selectLayout({ changed, tests }).files).toEqual([])
  })

  test('a changed apps/ file runs the tests named for its stem', () => {
    const own = [...tests, `${L}/chat-thread.layout.test.ts`]
    const changed = ['apps/playground/src/recipes/chat-thread.tsx']
    expect(names(selectLayout({ changed, tests: own }).files)).toEqual(['chat-thread'])
  })

  test('a changed apps/ file runs the tests whose fixture or sheet names it, through either', () => {
    const own = [...tests, `${L}/two-pane.layout.test.ts`, `${L}/marks.layout.test.ts`]
    const picked = selectLayout({
      changed: ['apps/playground/src/recipes/card.tsx'],
      tests: own,
      testSources: new Map([
        [`${L}/fixture/other-fixture.tsx`, "import { Card } from '@recipe/card'"],
        [`${L}/marks.layout.test.ts`, "const SHEET = './other.css'"],
        [`${L}/two-pane.layout.test.ts`, "const F = './fixture/other-fixture.tsx'"],
        [`${L}/charts.layout.test.ts`, "import '@recipe/card-fixture'"],
      ]),
      sheetSources: new Map([
        [`${L}/other.css`, "@source '../../../../apps/playground/src/recipes/card.tsx';"],
      ]),
    })
    expect(names(picked.files)).toEqual(['marks', 'two-pane'])
  })

  test('a changed playground route, demo or auth file runs every page sweep', () => {
    const swept = [
      ...tests,
      ...['cursor-sweep', 'control-fills', 'control-fills-dark', 'spacing-guard'].map(
        (n) => `${L}/${n}.layout.test.ts`,
      ),
    ]
    const pick = (file: string) =>
      names(selectLayout({ changed: [`apps/playground/src/${file}`], tests: swept }).files)
    const all = ['control-fills-dark', 'control-fills', 'cursor-sweep', 'spacing-guard']
    expect(pick('routes/kit/tree.tsx')).toEqual(all)
    expect(pick('routes/ref/parts.tsx')).toEqual(all)
    expect(pick('demo/nav-model.tsx')).toEqual(all)
    expect(pick('auth/layout.tsx')).toEqual(all)
    expect(pick('locales/kit/de.po')).toEqual([])
  })

  test("a changed helper in a test's own folder runs every test of that name beside the smoke set", () => {
    const own = ['control-fills', 'control-fills-dark'].map((n) => `${L}/${n}.layout.test.ts`)
    const changed = [`${L}/control-fills/suite.ts`]
    const picked = selectLayout({ changed, tests: [...tests, ...own] }).files
    for (const file of own) expect(picked).toContain(file)
  })

  test('a changed layout test runs itself and nothing else', () => {
    const file = `${L}/event-list.layout.test.ts`
    expect(selectLayout({ changed: [file], tests }).files).toEqual([file])
  })

  test('a src file runs the tests named for it and for its folder', () => {
    expect(names(selectLayout({ changed: [`${SRC}/charts/Meter.tsx`], tests }).files)).toEqual([
      'charts-w38-legend',
      'charts',
      'meter-marks',
    ])
  })

  test('a primitive runs the tests of the fixture that imports it', () => {
    const fixtureSources = new Map([
      [`${L}/fixture/ui-choice-fixture.tsx`, "import { Switch } from '../../../src/ui/switch'"],
    ])
    expect(
      names(selectLayout({ changed: [`${SRC}/ui/switch.tsx`], tests, fixtureSources }).files),
    ).toEqual(['ui-choice'])
  })

  test('a src file a layout test reads by path runs that test, not a same-folder one', () => {
    const cursor = `${L}/cursor.layout.test.ts`
    const testSources = new Map([
      [cursor, "join(REPO_ROOT, 'packages', 'basalt-ui', 'src', 'table', 'table.css')"],
      [`${L}/cards.layout.test.ts`, "join(dir, 'src', 'cards', 'table.css')"],
      [`${L}/slash.layout.test.ts`, "resolve(pkg, 'src/zeta/law.css')"],
    ])
    const all = [...tests, cursor, `${L}/cards.layout.test.ts`, `${L}/slash.layout.test.ts`]
    expect(
      names(selectLayout({ changed: [`${SRC}/table/table.css`], tests: all, testSources }).files),
    ).toEqual(['cursor'])
    expect(
      names(selectLayout({ changed: [`${SRC}/zeta/law.css`], tests: all, testSources }).files),
    ).toEqual(['slash'])
  })

  test('a shared helper that reads a src file by path runs the tests that import it', () => {
    const helper = `${L}/helper.ts`
    const user = `${L}/uses-helper.layout.test.ts`
    const other = `${L}/unrelated.layout.test.ts`
    const testSources = new Map([
      [helper, "join(dir, 'src', 'table', 'table.css')"],
      [user, "import { read } from './helper'"],
      [other, "import { read } from './elsewhere'"],
    ])
    expect(
      names(
        selectLayout({
          changed: [`${SRC}/table/table.css`],
          tests: [...tests, user, other],
          testSources,
        }).files,
      ),
    ).toEqual(['uses-helper'])
  })

  test('a fixture named by a join of its quoted path segments runs the test that names it', () => {
    const build = `${L}/chat-thread-build.ts`
    const testSources = new Map([
      [build, "join(REPO_ROOT, 'apps', 'playground', 'src', 'recipes', 'chat-thread-fixture.tsx')"],
    ])
    const all = [...tests, `${L}/chat-thread.layout.test.ts`]
    const picked = selectLayout({
      changed: ['apps/playground/src/recipes/chat-thread-fixture.tsx'],
      tests: all,
      testSources,
    })
    expect(names(picked.files)).toEqual(['chat-thread'])
    const other = new Map([
      [
        build,
        "join(REPO_ROOT, 'apps', 'playground', 'src', 'recipes', 'chat-thread-fixture-2.tsx')",
      ],
    ])
    expect(
      names(
        selectLayout({
          changed: ['apps/playground/src/recipes/chat-thread-fixture.tsx'],
          tests: all,
          testSources: other,
        }).files,
      ),
    ).toEqual([])
  })

  test('a comment that names a src file is not a read', () => {
    const testSources = new Map([
      [`${L}/page-kit.layout.test.ts`, "// join(dir, 'src', 'css', 'tailwind.css')\nconst x = 1"],
    ])
    const all = [...tests, `${L}/page-kit.layout.test.ts`]
    expect(
      names(selectLayout({ changed: [`${SRC}/css/tailwind.css`], tests: all, testSources }).files),
    ).toEqual([...SMOKE].toSorted())
  })

  test('a shared-folder file that a test reads runs that test and the smoke set', () => {
    const testSources = new Map([
      [`${L}/page-kit.layout.test.ts`, "join(dir, 'src', 'css', 'tailwind.css')"],
    ])
    const all = [...tests, `${L}/page-kit.layout.test.ts`]
    expect(
      names(selectLayout({ changed: [`${SRC}/css/tailwind.css`], tests: all, testSources }).files),
    ).toEqual([...SMOKE, 'page-kit'].toSorted())
  })

  test('a read of the same folder under another root does not place it', () => {
    const testSources = new Map([
      [`${L}/mysrc.layout.test.ts`, "resolve(pkg, 'my-src/zeta/law.css')"],
    ])
    const all = [...tests, `${L}/mysrc.layout.test.ts`]
    expect(
      names(selectLayout({ changed: [`${SRC}/zeta/law.css`], tests: all, testSources }).files),
    ).toEqual([...SMOKE].toSorted())
  })

  test("a root index.ts is placed only by a read of that path, not by a build helper's join", () => {
    const testSources = new Map([[`${L}/build.layout.test.ts`, "join(base, 'index.ts')"]])
    const all = [...tests, `${L}/build.layout.test.ts`]
    expect(
      names(selectLayout({ changed: [`${SRC}/index.ts`], tests: all, testSources }).files),
    ).toEqual([...SMOKE].toSorted())
  })

  test('a read split over lines with a trailing comment still places its file', () => {
    const testSources = new Map([
      [`${L}/trailing.layout.test.ts`, "join(dir, 'src', // sheet\n  'zeta', 'law.css')"],
    ])
    const all = [...tests, `${L}/trailing.layout.test.ts`]
    expect(
      names(selectLayout({ changed: [`${SRC}/zeta/law.css`], tests: all, testSources }).files),
    ).toEqual(['trailing'])
  })

  test('a fixture runs the tests named for it', () => {
    expect(
      names(selectLayout({ changed: [`${L}/fixture/ui-select-fixture.tsx`], tests }).files),
    ).toEqual(['ui-select'])
  })

  test('a change a name cannot place runs the smoke set', () => {
    for (const changed of [
      [`${SRC}/theme/derive.ts`],
      [`${SRC}/tokens/index.ts`],
      [`${L}/harness/engine.ts`],
      ['bun.lock'],
      [`${SRC}/ui/unknown-thing.tsx`],
    ]) {
      expect(names(selectLayout({ changed, tests }).files)).toEqual([...SMOKE].toSorted())
    }
  })

  test('a placed change does not also run the smoke set', () => {
    const { files } = selectLayout({ changed: [`${SRC}/charts/Meter.tsx`], tests })
    expect(files.some((f) => f.includes('hit-floor'))).toBe(false)
  })
})

describe('a rendered component', () => {
  test('runs the tests that import its fixture or scenario, and stops at the registry', () => {
    const scenarios = `${L}/fixture/v3/scenarios`
    const all = ['panels', 'shell-native'].map((n) => `${L}/${n}.layout.test.ts`)
    const testSources = new Map([
      [`${scenarios}/frame-mount.tsx`, "import { Sheet } from '../../../../../src/ui/sheet'"],
      [`${scenarios}/frame.ts`, "const m = () => import('./frame-mount')"],
      [`${L}/fixture/v3/registry.ts`, "import { frame } from './scenarios/frame'"],
      [all[0] as string, "import type { Spec } from './fixture/v3/scenarios/frame'"],
      [all[1] as string, "import { providedSlots } from './fixture/v3/registry'"],
    ])
    const picked = selectLayout({
      changed: [`${SRC}/ui/sheet.tsx`],
      tests: [...tests, ...all],
      testSources,
    })
    expect(names(picked.files)).toEqual(['panels'])
  })

  test('the real tree: a change to ui/sheet.tsx selects panels.layout.test.ts', () => {
    const files = readdirSync(L, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('node_modules'))
      .map((f) => `${L}/${f}`)
    const picked = selectLayout({
      changed: [`${SRC}/ui/sheet.tsx`],
      tests: files.filter((f) => f.endsWith('.layout.test.ts')),
      testSources: new Map(files.map((f) => [f, readFileSync(f, 'utf8')])),
    })
    expect(picked.files).toContain(`${L}/panels.layout.test.ts`)
  })
})

describe('browser tier', () => {
  const B = 'packages/basalt-ui/tests/browser'
  const browserTests = [`${B}/ui-badge.browser.test.ts`, `${B}/parts.browser.test.tsx`]
  const pick = (changed: string[]) => names(selectLayout({ changed, tests, browserTests }).files)

  test('a change only its files are named for still earns a shard, and none of them is a shard file', () => {
    for (const changed of [
      [`${SRC}/ui/badge.tsx`],
      [`${L}/fixture/ui-badge-fixture.tsx`],
      [`${B}/ui-badge.browser.test.ts`],
      [`${B}/page.ts`],
    ]) {
      expect(pick(changed)).toEqual([...SMOKE].toSorted())
    }
  })

  test('a change a layout file is named for runs that file alone, with no smoke set', () => {
    // `ui-choice` has a file in both tiers here, so the browser one is reached too
    const both = [...browserTests, `${B}/ui-choice.browser.test.ts`]
    const changed = [`${L}/fixture/ui-choice-fixture.tsx`]
    expect(names(selectLayout({ changed, tests, browserTests: both }).files)).toEqual(['ui-choice'])
  })

  test('a changed helper runs the layout files that import it, directly or through another helper', () => {
    const [direct, through, other] = ['charts', 'meter-marks', 'event-list'].map(
      (n) => `${L}/${n}.layout.test.ts`,
    ) as [string, string, string]
    const testSources = new Map([
      [direct, "import { axeViolations } from '../browser/axe'"],
      [`${L}/harness/a11y.ts`, "export { axeViolations } from '../../browser/axe'"],
      [through, "import { audit } from './harness/a11y'"],
      // a same-named helper of the layout tier is another module
      [other, "import { x } from './axe'"],
    ])
    const changed = [`${B}/axe.ts`]
    expect(names(selectLayout({ changed, tests, browserTests, testSources }).files)).toEqual(
      [...SMOKE, 'charts', 'meter-marks'].toSorted(),
    )
  })

  test('the real tree: a change to browser/axe.ts selects content.layout.test.ts', () => {
    const run = (name: string) => `${L}/${name}.layout.test.ts`
    const testSources = new Map([[run('content'), readFileSync(run('content'), 'utf8')]])
    const files = selectLayout({
      changed: [`${B}/axe.ts`],
      tests: [run('content')],
      testSources,
    }).files
    expect(files).toEqual([run('content')])
  })

  test('a change no page can see runs nothing', () => {
    expect(pick(['docs/validation.md'])).toEqual([])
  })
})

describe('fixtureImports', () => {
  test('keeps direct src modules, drops barrels and anything outside src', () => {
    const source = [
      "import { A } from '../../../src/ui/switch'",
      "import { B } from '../../../src/charts'",
      "import { C } from '../../../src/index'",
      "import { D } from './spec'",
      "import { E } from 'react'",
    ].join('\n')
    expect(fixtureImports(`${L}/fixture/x-fixture.tsx`, source)).toEqual([
      `${SRC}/ui/switch`,
      `${SRC}/charts`,
    ])
  })
})
