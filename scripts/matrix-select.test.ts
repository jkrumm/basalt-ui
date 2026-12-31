import { describe, expect, test } from 'bun:test'
import {
  EXPRESSION_INDEX,
  routePaths,
  scenarioPaths,
} from '../packages/basalt-ui/tests/quality/matrix/routes'
import {
  CAP_CELLS,
  SMOKE_PARTS,
  astroModel,
  changeText,
  makeVariables,
  qualityCells,
  qualityModel,
  selectAstro,
  selectMatrix,
} from './matrix-select'
import type { PageModel, Selection } from './matrix-select'

import { CORE, isLanguage, keepsCell } from '../packages/basalt-ui/tests/quality/matrix/core'
import { ENGLISH_LANGUAGES, TOUR_STOPS } from '../packages/basalt-ui/tests/quality/matrix/english'

const ROOT = new URL('..', import.meta.url).pathname
const quality = qualityModel(ROOT)
const astro = astroModel(ROOT)

const run = (
  changed: string[],
  { diffs = {}, model = quality }: { diffs?: Record<string, string>; model?: PageModel } = {},
): Selection =>
  selectMatrix({
    changed,
    model,
    exists: () => true,
    added: () => false,
    diffOf: (f) => diffs[f] ?? '',
  })

const pagesOf = (sel: Selection): string[] => (sel.mode === 'pages' ? sel.pages : [])
/** The selection of a change that cannot be placed on pages: the core cells and no page beside them. */
const coreOnly = (sel: Selection): void => {
  expect(sel).toMatchObject({ mode: 'pages', core: true, pages: [], cost: CORE.length })
}
/** The routes whose render imports `file`, read from the model the selection reads. */
const rendering = (file: string): string[] =>
  [...quality.pages].filter(([, files]) => files.has(file)).map(([route]) => route)

describe('the graph of the real tree', () => {
  test('every import of the playgrounds resolves to a file or a dependency', () => {
    expect(quality.unresolved).toEqual([])
    expect(astro.unresolved).toEqual([])
  })

  test('its pages are the routes and scenarios the matrix runs', () => {
    expect(new Set(quality.pages.keys())).toEqual(
      new Set([...routePaths(), EXPRESSION_INDEX, ...scenarioPaths()]),
    )
  })

  test('its cells: two per route of routes.ts, two per page of the hover guard, the language cells of a tour stop', () => {
    const routes = new Set([...routePaths(), EXPRESSION_INDEX])
    const pages = new Set([...routes, ...scenarioPaths()])
    const cells = [...quality.pages.keys()].reduce((sum, page) => sum + quality.cost(page), 0)
    const tour = Object.keys(TOUR_STOPS).length * ENGLISH_LANGUAGES.length
    expect(cells).toBe(2 * routes.size + 2 * pages.size + tour)
  })

  test('a core cell of a named page is counted once', () => {
    const own = quality.cost('/table')
    // The core's de cell of a tour stop is among a named page's cells.
    const ofTable = CORE.filter(
      (cell) => cell.route === '/table' && (!isLanguage(cell.kind) || cell.kind === 'de'),
    ).length
    expect(qualityCells(true, new Set(['/table']), quality.cost)).toBe(CORE.length - ofTable + own)
    expect(qualityCells(false, new Set(['/table']), quality.cost)).toBe(own)
  })

  test('the Astro smoke set names real parts, one per family', () => {
    for (const part of SMOKE_PARTS) expect(astro.pages.has(part)).toBe(true)
    expect(
      new Set(
        SMOKE_PARTS.map((part) => [...astro.families].find(([, ids]) => ids.includes(part))?.[0]),
      ),
    ).toEqual(new Set(astro.families.keys()))
  })
})

describe('selectMatrix', () => {
  test('skips when no input changed', () => {
    expect(run(['docs/validation.md', 'scripts/layout-select.ts']).mode).toBe('skip')
  })

  test('one primitive runs every route that renders it', () => {
    // A primitive few pages render: radio-group joined every table with the manage-view panel.
    const file = 'packages/basalt-ui/src/ui/date-picker.tsx'
    const sel = run([file])
    expect(rendering(file)).toContain('/kit/forms/dates')
    expect(sel.mode).toBe('pages')
    expect(pagesOf(sel)).toEqual(rendering(file).toSorted())
  })

  test.each([
    ['a token sheet', 'packages/basalt-ui/src/css/tokens.css'],
    ['a token module', 'packages/basalt-ui/src/tokens/derive.ts'],
    ['table.css', 'packages/basalt-ui/src/table/table.css'],
    ['the lockfile', 'bun.lock'],
    ['a deleted file', 'gone'],
  ])('%s runs the core', (_, file) => {
    const changed = file === 'gone' ? 'packages/basalt-ui/src/ui/gone.tsx' : file
    const sel = selectMatrix({
      changed: [changed],
      model: quality,
      exists: (f) => f !== 'packages/basalt-ui/src/ui/gone.tsx',
      added: () => false,
      diffOf: () => '',
    })
    coreOnly(sel)
  })

  test.each([
    'packages/basalt-ui/tests/quality/matrix/known.ts',
    'packages/basalt-ui/tests/support/test-browser.ts',
    'packages/basalt-ui/src/testing/quality.ts',
  ])("the matrix's own code runs the core, never the whole matrix: %s", (file) => {
    const sel = run(['packages/basalt-ui/src/ui/date-picker.tsx', file])
    expect(sel).toMatchObject({ mode: 'pages', core: true })
    expect(sel.mode === 'pages' && sel.cost).toBeLessThanOrEqual(CAP_CELLS)
  })

  test('a source module the harness imports, no page imports, runs the core', () => {
    // the pre-paint script: the document runs it in every cell, no route's render imports it
    const file = 'packages/basalt-ui/src/css/theme-script.ts'
    expect(quality.harness.has(file)).toBe(true)
    expect(rendering(file)).toEqual([])
    coreOnly(run([file]))
  })

  test('a scenario runs its own route', () => {
    expect(pagesOf(run(['apps/expression/src/scenarios/expr/n87/ExprN87.tsx']))).toEqual([
      '/scenarios/expr-n87',
    ])
  })

  test("a fixture of the expression app runs the routes that import it, none of the playground's", () => {
    const file = 'apps/expression/src/scenarios/expr/c12/fixture.ts'
    const sel = run([file])
    expect(rendering(file)).toContain('/scenarios/expr-c12')
    expect(pagesOf(sel)).toEqual(rendering(file).toSorted())
    expect(pagesOf(sel).every((route) => route.startsWith('/scenarios/expr-'))).toBe(true)
  })

  test('a module of the expression shell runs the core, which carries the expression index', () => {
    coreOnly(run(['apps/expression/src/routes/__root.tsx']))
    expect(CORE.map((cell) => cell.route)).toContain(EXPRESSION_INDEX)
  })

  test('a shell change runs the core, which carries the top layout page', () => {
    coreOnly(run(['packages/basalt-ui/src/shell/parts/top-nav.tsx']))
    expect(CORE.map((cell) => cell.route)).toContain('/kit/top-layout')
  })

  test('the playground keeps no expression scenario to run', () => {
    expect(pagesOf(run(['apps/playground/src/scenarios/mdx-scenario.tsx']))).toEqual([
      '/scenarios/mdx',
    ])
  })

  test('a branch of new scenarios runs those routes only', () => {
    const sel = run(
      [
        'apps/expression/src/scenarios/expr/n87/ExprN87.tsx',
        'apps/expression/src/scenarios/expr/n88/DESIGN.md',
        'apps/expression/src/scenarios/registry.tsx',
        'apps/expression/src/scenarios/scenario-info.ts',
        'apps/expression/src/demo/series.ts',
      ],
      {
        diffs: {
          'apps/expression/src/scenarios/registry.tsx':
            "+import { ExprN87Scenario } from './expr/n87/ExprN87'\n",
          'apps/expression/src/scenarios/scenario-info.ts': "+  {\n+    id: 'expr-n88',\n",
          'apps/expression/src/demo/series.ts': '+export const N87_SERIES = {}\n',
        },
      },
    )
    expect(pagesOf(sel)).toEqual(['/scenarios/expr-n87', '/scenarios/expr-n88'])
  })

  test('a changed line in the registry reaches every scenario: the core', () => {
    const sel = run(['apps/expression/src/scenarios/registry.tsx'], {
      diffs: {
        'apps/expression/src/scenarios/registry.tsx': "-  'expr-c10': a,\n+  'expr-c10': b,\n",
      },
    })
    coreOnly(sel)
  })

  test('a deleted test runs nothing', () => {
    const sel = selectMatrix({
      changed: ['packages/basalt-ui/src/ui/gone.test.tsx'],
      model: quality,
      exists: () => false,
      added: () => false,
      diffOf: () => '',
    })
    expect(sel.mode).toBe('skip')
  })

  test('a source no page imports runs nothing', () => {
    expect(
      run(['packages/basalt-ui/src/cli/index.ts', 'packages/basalt-ui/src/ui/button.test.tsx'])
        .mode,
    ).toBe('skip')
  })

  test('a file the graph cannot read runs the core', () => {
    coreOnly(run(['apps/playground/public/icon.png']))
  })
})

describe('a new route', () => {
  const page = 'apps/playground/src/routes/kit/cells.tsx'
  /** a package module most pages reach, so the change is the core alone */
  const core = 'packages/basalt-ui/src/table/use-data-table.ts'
  const pick = (added: boolean): string[] =>
    pagesOf(
      selectMatrix({
        changed: [core, page],
        model: quality,
        exists: () => true,
        added: (file) => added && file === page,
        diffOf: () => '',
      }),
    )

  test('runs beside the core of a change that reaches most pages', () => {
    expect(rendering(core).length).toBeGreaterThan(quality.pages.size / 2)
    expect(pick(true)).toEqual(['/kit/cells'])
  })

  test('a `-` helper or a non-.tsx file under routes is no route', () => {
    const files = ['kit/-cells.tsx', 'kit/__cells.tsx', 'kit/cells.ts'].map(
      (name) => `apps/playground/src/routes/${name}`,
    )
    const m: PageModel = {
      ...quality,
      pages: new Map([...quality.pages, ['/helper-page', new Set(files)]]),
    }
    const sel = selectMatrix({
      changed: [core, ...files],
      model: m,
      exists: () => true,
      added: (file) => files.includes(file),
      diffOf: () => '',
    })
    coreOnly(sel)
  })

  test('an edited route in the same change stays under the core', () => {
    expect(pick(false)).toEqual([])
  })
})

describe('the demo of a tour stop', () => {
  const demo = 'apps/playground/src/demo/charts/strips.tsx'
  /** a package module most pages reach, so the change alone would be the core */
  const wide = 'packages/basalt-ui/src/table/use-data-table.ts'

  test('names its page beside the core of a wide change', () => {
    expect(pagesOf(run([wide, demo]))).toContain('/charts')
  })

  test('and the named page runs its de and zh-Hans cells, no other language', () => {
    const filter = { run: 'sampled' as const, routes: new Set(['/charts', '/cards']), core: false }
    const kept = (route: string): string[] =>
      (['de', 'es', 'fr', 'zh-Hans'] as const).filter((kind) =>
        keepsCell(filter, kind, route, 'phone'),
      )
    expect(kept('/charts')).toEqual(['de', 'zh-Hans'])
    expect(kept('/cards')).toEqual([])
  })
})

describe('the cap', () => {
  const page = (n: number): string => `/p${String(n).padStart(2, '0')}`
  /** forty pages of four cells; `a.ts` reaches the first `n` of them */
  const model = (n: number): PageModel => ({
    pages: new Map(
      Array.from({ length: 40 }, (_, i) => [
        page(i),
        new Set(i < n ? ['apps/playground/src/a.ts'] : []),
      ]),
    ),
    shared: new Set(['apps/playground/src/shell.ts']),
    harness: new Set(),
    cost: () => 4,
  })
  const pickOf = (m: PageModel, changed: string[]) =>
    selectMatrix({ changed, model: m, exists: () => true, added: () => false, diffOf: () => '' })

  test('a reach under the cap runs whole, without the core', () => {
    const sel = pickOf(model(12), ['apps/playground/src/a.ts'])
    expect(sel).toMatchObject({ core: false, cost: 48 })
    expect(pagesOf(sel)).toHaveLength(12)
  })

  test('a reach over the cap runs the core and an even sample, within the cap', () => {
    const sel = pickOf(model(18), ['apps/playground/src/a.ts'])
    expect(sel).toMatchObject({ mode: 'pages', core: true })
    if (sel.mode !== 'pages') return
    expect(sel.cost).toBeLessThanOrEqual(CAP_CELLS)
    expect(sel.pages.length).toBeGreaterThan(0)
  })

  test('a reach of most pages, or a shared module, runs the core alone', () => {
    coreOnly(pickOf(model(30), ['apps/playground/src/a.ts']))
    coreOnly(pickOf(model(0), ['apps/playground/src/shell.ts']))
  })
})

describe('selectAstro', () => {
  const runAstro = (changed: string[]): Selection =>
    selectAstro(
      { changed, model: astro, exists: () => true, added: () => false, diffOf: () => '' },
      astro.families,
    )

  test('skips when no input changed', () => {
    expect(runAstro(['apps/playground/src/routes/table.tsx']).mode).toBe('skip')
  })

  test('a package source file runs every part; a test beside it runs none', () => {
    expect(runAstro(['packages/basalt-ui/src/ui/radio-group.tsx']).mode).toBe('all')
    expect(runAstro(['packages/basalt-ui/src/ui/radio-group.test.tsx']).mode).toBe('skip')
  })

  test('a dependency change in the lockfile runs every part', () => {
    expect(runAstro(['packages/basalt-ui/package.json', 'bun.lock']).mode).toBe('all')
  })

  test('a token sheet and table.css run every part; the build config runs the smoke set', () => {
    expect(runAstro(['packages/basalt-ui/src/css/tokens.css']).mode).toBe('all')
    expect(runAstro(['packages/basalt-ui/src/table/table.css']).mode).toBe('all')
    expect(pagesOf(runAstro(['packages/basalt-ui/tsup.config.ts']))).toEqual([...SMOKE_PARTS])
  })

  test('never every part: the matrix scripts run the smoke set, a record line its part', () => {
    expect(pagesOf(runAstro(['apps/playground-astro/scripts/measure.ts']))).toEqual([
      ...SMOKE_PARTS,
    ])
    const record = (diff: string): Selection =>
      selectAstro(
        {
          changed: ['docs/v3/verdicts/astro-matrix.json'],
          model: astro,
          exists: () => true,
          added: () => false,
          diffOf: () => diff,
        },
        astro.families,
      )
    expect(
      pagesOf(record('-    {"id":"badge","family":"ui"}\n+    {"id":"badge","family":"ui"}\n')),
    ).toEqual(['badge'])
    expect(pagesOf(record('-    "js": 72967,\n+    "js": 72968,\n'))).toEqual([...SMOKE_PARTS])
    const raise = selectAstro(
      {
        changed: ['docs/v3/verdicts/astro-matrix-raises/issue-1.json'],
        model: astro,
        exists: () => true,
        added: () => true,
        diffOf: () => '+    "badge.css": 40\n',
      },
      astro.families,
    )
    expect(pagesOf(raise)).toEqual(['badge'])
  })

  test("a family's entries run that family", () => {
    expect(pagesOf(runAstro(['apps/playground-astro/src/parts/table/index.ts']))).toEqual(
      [...(astro.families.get('table') ?? [])].toSorted(),
    )
  })

  test('the site pages are checked when the site changed, with or without a reached part', () => {
    expect(runAstro(['apps/playground-astro/site/pages/index.astro'])).toMatchObject({
      mode: 'pages',
      pages: [],
      site: true,
    })
    const both = runAstro([
      'apps/playground-astro/scripts/site-pages.ts',
      'apps/playground-astro/src/parts/table/index.ts',
    ])
    expect(both).toMatchObject({ site: true })
    expect(pagesOf(both)).toEqual(expect.arrayContaining(astro.families.get('table') ?? []))
    expect(runAstro(['apps/playground-astro/src/parts/table/index.ts'])).not.toHaveProperty('site')
  })

  test("the package's tests, docs and gates run nothing", () => {
    expect(
      runAstro([
        'packages/basalt-ui/tests/cli/init.test.ts',
        'packages/basalt-ui/README.md',
        'packages/basalt-ui/scripts/check-budgets/areas/ui.ts',
        'packages/basalt-ui/configs/oxlint-app.json',
      ]).mode,
    ).toBe('skip')
  })
})

describe('changeText', () => {
  test('reads the file itself when the merge base lacks it: an untracked file diffs as nothing', () => {
    const raise = '{ "badge.css": 40 }'
    const from = { diff: () => '', text: () => raise }
    expect(changeText({ ...from, inBase: false })).toBe(raise)
    expect(changeText({ ...from, inBase: true })).toBe('')
  })
})

describe('makeVariables', () => {
  const pages = { mode: 'pages', cost: 0, reasons: [] } as const

  test('hands the Makefile the cells of the quality matrix', () => {
    expect(makeVariables({ ...pages, core: true, pages: [] }, false)).toBe(
      'BASALT_MATRIX_CORE=1 BASALT_MATRIX_ROUTES=',
    )
    expect(makeVariables({ ...pages, core: false, pages: ['/a', '/peek/12'] }, false)).toBe(
      'BASALT_MATRIX_CORE=0 BASALT_MATRIX_ROUTES=/a,/peek/12',
    )
    expect(makeVariables({ mode: 'skip', reasons: [] }, false)).toBe('skip')
  })

  test('and the Astro parts, `none` where only the site is checked', () => {
    expect(makeVariables({ ...pages, core: false, pages: [], site: true }, true)).toBe(
      'ASTRO_PARTS=none ASTRO_SITE=1',
    )
    expect(makeVariables({ ...pages, core: false, pages: ['badge'] }, true)).toBe(
      'ASTRO_PARTS=badge ASTRO_SITE=0',
    )
    expect(makeVariables({ mode: 'all', reasons: [] }, true)).toBe('ASTRO_PARTS=all ASTRO_SITE=1')
  })
})
