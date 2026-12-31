import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { detect, detectFindings } from './detect'
import type { Finding } from './detect'
import { planOut, shot } from './index'
import { AT_REST_NOTE } from './types'
import type {
  AnchorMetrics,
  FilmLive,
  FilmRoute,
  ListDensity,
  PageDensity,
  ShotMetrics,
  ShotRecord,
} from './types'

const DESKTOP = '1800x1200'
const PHONE = '390x844'

const dirs: string[] = []
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'detect-'))
  dirs.push(d)
  return d
}
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

const SIDES = { top: 8, right: 8, bottom: 8, left: 8 }
const anchor = (over: Partial<AnchorMetrics> = {}): AnchorMetrics => ({
  route: '/',
  name: 'card',
  scheme: 'light',
  viewport: DESKTOP,
  box: { width: 300, height: 120 },
  padding: SIDES,
  gap: { row: 8, column: 8 },
  radius: 8,
  borderWidth: 0,
  fontSizes: [12, 14],
  nested: [],
  emptyRatio: 0.1,
  small: [],
  overlaps: [],
  ...over,
})
const okShot = (over: Partial<ShotRecord> = {}): ShotRecord => ({
  route: '/',
  name: 'card',
  scheme: 'light',
  viewport: DESKTOP,
  state: 'rest',
  file: 'png/a.png',
  status: 'ok',
  ...over,
})
const metrics = (over: Partial<ShotMetrics> = {}): ShotMetrics => ({
  version: 1,
  generatedAt: '2026-10-18T00:00:00.000Z',
  base: 'http://x',
  routes: ['/'],
  viewports: [DESKTOP, PHONE],
  schemes: ['light', 'dark'],
  states: ['rest'],
  scale: [
    {
      scheme: 'light',
      viewport: DESKTOP,
      spacing: { xs: 4, sm: 8, md: 12, lg: 16 },
      radius: { sm: 4, md: 8, lg: 12 },
      fontSizes: { xs: 12, sm: 14 },
    },
  ],
  anchors: [anchor()],
  shots: [okShot()],
  ...over,
})
const rules = (m: ShotMetrics, lint?: unknown): string[] =>
  detectFindings(m, lint as never).map((f) => f.rule)

describe('detectFindings', () => {
  test('a clean round has no findings', () => {
    expect(detectFindings(metrics())).toEqual([])
  })

  test('craft-6/control-overlap: overlapping controls are one P1 naming both', () => {
    const pair = 'button.step "Increase" × button.done "Finish"'
    const f = detectFindings(metrics({ anchors: [anchor({ controlOverlaps: [pair] })] }))
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-6/control-overlap', severity: 'P1' })
    expect(f[0]?.defect).toContain(pair)
  })

  test('a route that declares some state, or skipped one by choice, is not flagged', () => {
    const m = metrics({
      shots: [
        okShot({ state: 'empty' }),
        okShot({
          state: 'loading',
          file: null,
          status: 'not-declared',
          note: 'anchor does not declare this state',
        }),
      ],
    })
    expect(rules(m)).toEqual([])
  })

  test('craft-7/states-ignored: a state shot equal to rest is P1 and says which state', () => {
    const m = metrics({ shots: [okShot(), okShot({ state: 'empty', ignored: true })] })
    const f = detectFindings(m)
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-7/states-ignored', severity: 'P1', anchor: 'card' })
    expect(f[0]?.defect).toContain('?shot-state=empty')
    expect(f[0]?.cite).toContain('.ignored')
  })

  test('craft-7/states-ignored is P2, never P1, where the rest frame already draws the state', () => {
    for (const state of ['empty', 'loading', 'error'] as const) {
      const m = metrics({ shots: [okShot({ state, note: AT_REST_NOTE })] })
      expect(detectFindings(m).map((f) => [f.rule, f.severity])).toEqual([
        ['craft-7/states-ignored', 'P2'],
      ])
    }
  })

  test('craft-6/cut-figure: one P1 per cut figure, grouped across scheme × viewport on any route', () => {
    const page = {
      route: '/stats',
      overflowX: 0,
      cutFigures: [{ anchor: 'card', name: 'API', text: 'Up' }],
    }
    const f = detectFindings(
      metrics({
        pages: [
          { ...page, scheme: 'light', viewport: PHONE },
          { ...page, scheme: 'dark', viewport: PHONE },
        ],
      }),
    )
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({
      rule: 'craft-6/cut-figure',
      severity: 'P1',
      anchor: 'card',
      where: [`light/${PHONE}`, `dark/${PHONE}`],
      defect: "The figure 'Up' of 'API' is cut to an ellipsis.",
    })
  })

  test('craft-1/off-scale-inset names the off-scale side (P1)', () => {
    const f = detectFindings(
      metrics({ anchors: [anchor({ padding: { ...SIDES, left: 10 } })] }),
    ).find((x) => x.rule === 'craft-1/off-scale-inset')
    expect(f).toMatchObject({ severity: 'P1', anchor: 'card' })
    expect(f?.cite).toContain('padding')
    expect(f?.defect).toContain('10')
  })
  test('zero and "full" are never off-scale', () => {
    const m = metrics({
      anchors: [anchor({ padding: { top: 0, right: 0, bottom: 0, left: 0 }, radius: 'full' })],
    })
    expect(rules(m)).toEqual([])
  })
  test('craft-1/off-scale-gap', () => {
    const m = metrics({ anchors: [anchor({ gap: { row: 8, column: 9.5 } })] })
    expect(rules(m)).toEqual(['craft-1/off-scale-gap'])
  })
  test('craft-1/off-scale-radius', () => {
    const m = metrics({ anchors: [anchor({ radius: 10 })] })
    expect(rules(m)).toEqual(['craft-1/off-scale-radius'])
  })
  test('an off-scale value within 1 px of a step is polish (P3)', () => {
    const m = metrics({ anchors: [anchor({ radius: 8.5 })] })
    expect(detectFindings(m)[0]).toMatchObject({ rule: 'craft-1/off-scale-radius', severity: 'P3' })
    expect(detectFindings(m)[0]?.defect).toStartWith('Radius 8.5px is not a radius step (')
  })
  test('a scheme × viewport with no scale entry skips the off-scale check', () => {
    const m = metrics({ anchors: [anchor({ scheme: 'dark', radius: 99 })] })
    expect(detectFindings(m)).toEqual([])
  })
  test('a scale is matched by route: a route-bound entry judges only its own route', () => {
    const entry = (route: string | undefined, radius: Record<string, number>) => ({
      ...(route ? { route } : {}),
      scheme: 'light' as const,
      viewport: DESKTOP,
      spacing: { sm: 8 },
      radius,
      fontSizes: { xs: 12 },
    })
    const m = metrics({
      scale: [entry('/', { md: 8 }), entry('/other', { md: 10 })],
      anchors: [anchor({ radius: 10 }), anchor({ route: '/other', radius: 10 })],
    })
    const f = detectFindings(m)
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-1/off-scale-radius', route: '/' })
    // An entry with no route stands for every route.
    expect(
      rules(metrics({ scale: [entry(undefined, { md: 10 })], anchors: [anchor({ radius: 10 })] })),
    ).toEqual([])
  })
  test('an anchor from an older metrics.json without small or overlaps is clean', () => {
    const { small: _s, overlaps: _o, ...old } = anchor()
    expect(rules(metrics({ anchors: [old as AnchorMetrics] }))).toEqual([])
  })
  test('an empty step list judges nothing off-scale', () => {
    const m = metrics({
      scale: [{ scheme: 'light', viewport: DESKTOP, spacing: {}, radius: {}, fontSizes: {} }],
      anchors: [anchor({ radius: 99, gap: { row: 99, column: 99 } })],
    })
    expect(rules(m)).toEqual([])
  })
  test('craft-1/off-scale-radius: a nested radius off the scale is always P1, on-scale and 0 pass', () => {
    const nested = (radius: number) => [{ path: 'div.chip', radius, padding: SIDES }]
    const run = (radius: number, over: Partial<AnchorMetrics> = {}) =>
      detectFindings(
        metrics({ anchors: [anchor({ radius: 12, nested: nested(radius), ...over })] }),
      )
    const [f] = run(3)
    expect(f).toMatchObject({ rule: 'craft-1/off-scale-radius', severity: 'P1' })
    expect(f?.defect).toContain('div.chip 3px')
    expect(run(6)[0]?.severity).toBe('P1')
    expect(run(4)).toEqual([])
    expect(run(0)).toEqual([])
  })
  test('craft-1: a device frame and what sits in its screen take neither a radius step nor a nested step', () => {
    const nested = [
      { path: 'div.body', radius: 44, padding: SIDES, device: true as const, parent: null },
      { path: 'div.screen', radius: 9, padding: SIDES, device: true as const, parent: 0 },
      { path: 'div.shot', radius: 8, padding: SIDES, parent: 1 },
    ]
    expect(rules(metrics({ anchors: [anchor({ radius: 12, nested })] }))).toEqual([])
  })
  test('the nested radius check follows a knob-shifted scale', () => {
    const shifted = metrics({
      scale: [
        {
          scheme: 'light',
          viewport: DESKTOP,
          spacing: { sm: 8 },
          radius: { sm: 3, md: 9 },
          fontSizes: { xs: 12 },
        },
      ],
      anchors: [anchor({ radius: 9, nested: [{ path: 'i', radius: 3, padding: SIDES }] })],
    })
    expect(rules(shifted)).toEqual([])
  })
  test('craft-1/nested-radius-step: a nested surface within 3 px of its parent fails', () => {
    const path = 'div.inner'
    const m = metrics({
      anchors: [anchor({ nested: [{ path, radius: 8, padding: SIDES }] })],
    })
    expect(rules(m)).toEqual(['craft-1/nested-radius-step'])
    const ok = metrics({
      anchors: [anchor({ radius: 12, nested: [{ path, radius: 8, padding: SIDES }] })],
    })
    expect(rules(ok)).toEqual([])
  })
  test('craft-1/nested-radius-step: a child flush in the corner shares its parent’s radius', () => {
    const at = (radius: number, flush?: true) => {
      const nested = [
        {
          path: 'figure > figcaption',
          radius,
          padding: SIDES,
          parent: null,
          ...(flush && { flush }),
        },
      ]
      return rules(metrics({ anchors: [anchor({ radius: 12, nested })] }))
    }
    expect(at(12, true)).toEqual([])
    expect(at(11.5, true)).not.toContain('craft-1/nested-radius-step')
    expect(at(10, true)).toContain('craft-1/nested-radius-step')
    expect(at(12)).toEqual(['craft-1/nested-radius-step'])
  })
  test('craft-1/nested-radius-step: a path-equal sibling is not the parent; the DOM index decides', () => {
    const sibling = { path: 'div.x', radius: 8, padding: SIDES, parent: null }
    const child = { path: 'div.x > div.y', radius: 8, padding: SIDES, parent: null }
    expect(rules(metrics({ anchors: [anchor({ radius: 12, nested: [sibling, child] })] }))).toEqual(
      [],
    )
  })
  test('craft-1/nested-radius-step: a nested surface is checked against the parent its DOM index names', () => {
    const nested = [
      { path: 'div.a', radius: 8, padding: SIDES, parent: null },
      { path: 'div.b > div.c', radius: 8, padding: SIDES, parent: 0 },
    ]
    expect(rules(metrics({ anchors: [anchor({ radius: 12, nested })] }))).toEqual([
      'craft-1/nested-radius-step',
    ])
  })
  test('craft-1/scale-error when the theme scale was not read', () => {
    expect(rules(metrics({ scaleError: 'no styles' }))).toEqual(['craft-1/scale-error'])
    expect(rules(metrics({ scale: [] }))).toEqual(['craft-1/scale-error'])
  })

  test('craft-2/font-sizes: more than three distinct sizes (P1)', () => {
    const f = detectFindings(metrics({ anchors: [anchor({ fontSizes: [11, 12, 12, 14, 16] })] }))
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-2/font-sizes', severity: 'P1' })
    expect(rules(metrics({ anchors: [anchor({ fontSizes: [12, 12, 14, 16] })] }))).toEqual([])
  })
  test('craft-2/font-sizes: figure numerals are their own ladder of two sizes', () => {
    const hero = anchor({ fontSizes: [12, 13, 15], figureSizes: [18, 30] })
    expect(rules(metrics({ anchors: [hero] }))).toEqual([])
    const f = detectFindings(
      metrics({ anchors: [anchor({ fontSizes: [12, 13, 15], figureSizes: [18, 24, 30] })] }),
    )
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-2/font-sizes', severity: 'P1' })
    expect(f[0]?.cite).toEndWith('.figureSizes')
  })
  test('craft-1/nested-radius-step: a control keeps the control radius and is not stepped', () => {
    const nested = [
      { path: 'div.inset', radius: 8, padding: SIDES, parent: null },
      { path: 'div.inset > input', radius: 8, padding: SIDES, parent: 0, control: true as const },
    ]
    expect(rules(metrics({ anchors: [anchor({ radius: 12, nested })] }))).toEqual([])
    const surface = [
      { path: 'div.inset', radius: 8, padding: SIDES, parent: null },
      { path: 'div.inset > div.tile', radius: 8, padding: SIDES, parent: 0 },
    ]
    expect(rules(metrics({ anchors: [anchor({ radius: 12, nested: surface })] }))).toEqual([
      'craft-1/nested-radius-step',
    ])
  })

  test('craft-1/nested-radius-step: a surface on an open overlay has no corner to step from; one inside it still steps', () => {
    const onSheet = [{ path: 'div.card', radius: 12, padding: SIDES, parent: null }]
    expect(
      rules(
        metrics({ anchors: [anchor({ name: 'drawer-content-1', radius: 12, nested: onSheet })] }),
      ),
    ).toEqual([])
    expect(
      rules(metrics({ anchors: [anchor({ name: 'card-1', radius: 12, nested: onSheet })] })),
    ).toEqual(['craft-1/nested-radius-step'])
    const inner = [
      ...onSheet,
      { path: 'div.card > div.tile', radius: 12, padding: SIDES, parent: 0 },
    ]
    expect(
      rules(
        metrics({ anchors: [anchor({ name: 'drawer-content-1', radius: 12, nested: inner })] }),
      ),
    ).toEqual(['craft-1/nested-radius-step'])
  })

  test('craft-3/empty-region at 0.4 and above, not below', () => {
    expect(rules(metrics({ anchors: [anchor({ emptyRatio: 0.4 })] }))).toEqual([
      'craft-3/empty-region',
    ])
    expect(rules(metrics({ anchors: [anchor({ emptyRatio: 0.39 })] }))).toEqual([])
  })

  test('craft-6/overlap: text boxes covering each other are P1 and listed', () => {
    const f = detectFindings(
      metrics({ anchors: [anchor({ overlaps: ['div.a × span.b', 'p × em'] })] }),
    )
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-6/overlap', severity: 'P1', layer: 'layout' })
    expect(f[0]?.defect).toContain('div.a × span.b; p × em')
  })

  test('craft-7/empty-at-rest: a frame drawing its empty phase in the rest shot is P2 and named', () => {
    const f = detectFindings(
      metrics({ anchors: [anchor({ emptyAtRest: ['stat-cell Win rate', 'chart-box'] })] }),
    )
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-7/empty-at-rest', severity: 'P2', layer: 'content' })
    expect(f[0]?.defect).toContain('stat-cell Win rate; chart-box')
    expect(rules(metrics({ anchors: [anchor({ emptyAtRest: [] })] }))).toEqual([])
  })

  test('craft-6/hidden-column: a column hidden at the widest viewport is P1 and named, not at a phone', () => {
    const hidden = ['Cycle summary: peak', 'Cycle summary: id']
    const wide = detectFindings(metrics({ anchors: [anchor({ hiddenColumns: hidden })] }))
    expect(wide).toHaveLength(1)
    expect(wide[0]).toMatchObject({
      rule: 'craft-6/hidden-column',
      severity: 'P1',
      layer: 'layout',
    })
    expect(wide[0]?.defect).toContain('Cycle summary: peak; Cycle summary: id')
    expect(
      rules(metrics({ anchors: [anchor({ viewport: PHONE, hiddenColumns: hidden })] })),
    ).toEqual([])
  })

  test('craft-6/hidden-column: a column in no phone card is P1 at the narrowest viewport only', () => {
    const left = ['Cycle summary: id']
    const phone = detectFindings(
      metrics({ anchors: [anchor({ viewport: PHONE, cardLeftColumns: left })] }),
    )
    expect(phone).toHaveLength(1)
    expect(phone[0]).toMatchObject({ rule: 'craft-6/hidden-column', severity: 'P1' })
    expect(phone[0]?.defect).toContain('no phone card slot')
    expect(rules(metrics({ anchors: [anchor({ cardLeftColumns: left })] }))).toEqual([])
  })

  test('craft-6/picture-over-text: a picture covering text is P1 and listed; an empty list is clean', () => {
    const f = detectFindings(
      metrics({ anchors: [anchor({ coveredText: ['h2.title under div.hero', 'p under img'] })] }),
    )
    expect(f[0]).toMatchObject({
      rule: 'craft-6/picture-over-text',
      severity: 'P1',
      layer: 'layout',
    })
    expect(f[0]?.defect).toContain('h2.title under div.hero')
    expect(rules(metrics({ anchors: [anchor({ coveredText: [] })] }))).toEqual([])
  })

  test('craft-6/leaves-tile: text or a picture running out of its tile is P1 and listed; an empty list is clean', () => {
    const f = detectFindings(
      metrics({ anchors: [anchor({ leavingTile: ['h2.title leaves div.tile by 12 px bottom'] })] }),
    )
    expect(f[0]).toMatchObject({ rule: 'craft-6/leaves-tile', severity: 'P1', layer: 'layout' })
    expect(f[0]?.defect).toContain('h2.title leaves div.tile by 12 px bottom')
    expect(rules(metrics({ anchors: [anchor({ leavingTile: [] })] }))).toEqual([])
  })

  test('craft-6/cut-text: cut text is P1 on an app and a site; an empty list is clean', () => {
    const cutText = ['span.badge "+12 %" by 9 px']
    for (const rubric of [undefined, 'content' as const]) {
      const f = detectFindings(
        metrics({ anchors: [anchor({ cutText })], ...(rubric && { rubric }) }),
      )
      expect(f.map((x) => [x.rule, x.severity])).toEqual([['craft-6/cut-text', 'P1']])
      expect(f[0]?.defect).toContain('span.badge')
    }
    expect(rules(metrics({ anchors: [anchor({ cutText: [] })] }))).toEqual([])
  })

  test('craft-3/empty-tile and lone-tile: read on a site only', () => {
    const tiles = anchor({
      emptyTiles: ['div.tile 55% of 240 px'],
      loneTiles: ['div.wall last row fills 24%'],
    })
    const f = detectFindings(metrics({ rubric: 'content', anchors: [tiles] }))
    expect(f.map((x) => [x.rule, x.severity])).toEqual([
      ['craft-3/empty-tile', 'P1'],
      ['craft-3/lone-tile', 'P2'],
    ])
    expect(rules(metrics({ anchors: [tiles] }))).toEqual([])
    const clean = anchor({ emptyTiles: [], loneTiles: [] })
    expect(rules(metrics({ rubric: 'content', anchors: [clean] }))).toEqual([])
  })

  test('an anchor from an older metrics.json without coveredText or leavingTile is clean', () => {
    expect(rules(metrics({ anchors: [anchor()] }))).toEqual([])
  })

  test('craft-6/hit-floor: a control under 24 px is P1 and listed', () => {
    const f = detectFindings(metrics({ anchors: [anchor({ small: ['button.x 20x20'] })] }))
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'craft-6/hit-floor', severity: 'P1', layer: 'layout' })
    expect(f[0]?.defect).toContain('button.x 20x20')
  })

  test('craft-6/document-overflow: a page wider than its viewport is P1, a fitting one is clean', () => {
    const page = (overflowX: number, viewport = PHONE) => ({
      route: '/',
      scheme: 'light' as const,
      viewport,
      overflowX,
    })
    const f = detectFindings(metrics({ pages: [page(0, DESKTOP), page(37)] }))
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({
      rule: 'craft-6/document-overflow',
      severity: 'P1',
      route: '/',
      where: [`light/${PHONE}`],
    })
    expect(f[0]?.defect).toContain('37px')
    expect(rules(metrics({ pages: [page(0)] }))).toEqual([])
  })

  test('scan/shot-error: an error shot is P0 and cites its file note', () => {
    const m = metrics({
      shots: [okShot({ status: 'error', file: null, note: 'anchor not found' })],
    })
    const f = detectFindings(m)
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'scan/shot-error', severity: 'P0', anchor: 'card' })
    expect(f[0]?.defect).toContain('anchor not found')
  })
  test('absent, not-declared and skipped shots are not defects', () => {
    const m = metrics({
      shots: ['absent', 'not-declared', 'skipped'].map((status) =>
        okShot({ status: status as ShotRecord['status'], file: null }),
      ),
    })
    expect(rules(m)).toEqual([])
  })
  test('scan/no-anchors: zero anchors is P0', () => {
    const f = detectFindings(metrics({ anchors: [] }))
    expect(f.map((x) => [x.rule, x.severity])).toEqual([['scan/no-anchors', 'P0']])
  })

  test('the same defect across schemes and viewports is one finding listing where', () => {
    const m = metrics({
      scale: (['light', 'dark'] as const).flatMap((scheme) =>
        [DESKTOP, PHONE].map((viewport) => ({
          ...metrics().scale[0]!,
          scheme,
          viewport,
        })),
      ),
      anchors: [
        anchor({ emptyRatio: 0.5 }),
        anchor({ emptyRatio: 0.5, viewport: PHONE }),
        anchor({ emptyRatio: 0.5, scheme: 'dark' }),
      ],
    })
    const f = detectFindings(m)
    expect(f).toHaveLength(1)
    expect(f[0]?.where).toEqual([`light/${DESKTOP}`, `light/${PHONE}`, `dark/${DESKTOP}`])
  })

  test('findings run content → layout → style', () => {
    const m = metrics({
      anchors: [anchor({ radius: 10, emptyRatio: 0.5 })],
      shots: [okShot({ status: 'error', file: null, note: 'boom' })],
    })
    expect(detectFindings(m).map((f) => f.layer)).toEqual(['content', 'layout', 'style'])
  })

  describe('oxlint report', () => {
    const diag = (code: string, severity: string, over: object = {}) => ({
      message: 'Never set p on a Card',
      code,
      severity,
      filename: 'src/routes/home.tsx',
      labels: [{ span: { offset: 10, length: 4, line: 12, column: 7 } }],
      ...over,
    })
    test('each basalt/* diagnostic becomes a style finding; other rules are ignored', () => {
      const f = detectFindings(metrics(), {
        diagnostics: [diag('basalt(card-inset)', 'error'), diag('eslint(no-debugger)', 'warning')],
      })
      expect(f).toHaveLength(1)
      expect(f[0]).toMatchObject({
        rule: 'lint/basalt/card-inset',
        severity: 'P1',
        layer: 'style',
        anchor: 'src/routes/home.tsx',
      })
      expect(f[0]?.cite).toBe('src/routes/home.tsx:12:7')
    })
    test('a warning is P2', () => {
      const f = detectFindings(metrics(), { diagnostics: [diag('basalt(card-inset)', 'warning')] })
      expect(f[0]?.severity).toBe('P2')
    })
    test('only the real `basalt(rule)` code is read', () => {
      expect(
        detectFindings(metrics(), { diagnostics: [diag('basalt/card-inset', 'error')] }),
      ).toEqual([])
    })
  })
})

describe('density findings', () => {
  const page = { route: '/work', scheme: 'light', viewport: DESKTOP, overflowX: 0 } as const
  const list = (over: Partial<ListDensity> = {}): ListDensity => ({
    list: 'Changes',
    rows: 20,
    repeated: [],
    cut: 0,
    bare: [],
    names: [],
    ...over,
  })
  const read = (
    density: PageDensity,
    over: Partial<ShotMetrics> = {},
    viewport: string = DESKTOP,
  ) => detectFindings(metrics({ pages: [{ ...page, viewport, density }], ...over }))

  test('words: over 450, or over the number the manifest gives the route, at 1800x1200 alone', () => {
    expect(read({ words: 450, lists: [] })).toEqual([])
    expect(read({ words: 451, lists: [] })).toMatchObject([
      { rule: 'density/words', severity: 'P2', route: '/work' },
    ])
    expect(read({ words: 600, lists: [] }, { wordBudgets: { '/work': 600 } })).toEqual([])
    expect(read({ words: 200, lists: [] }, { wordBudgets: { '/work': 199 } })).toHaveLength(1)
    expect(read({ words: 900, lists: [] }, {}, '1280x800')).toEqual([])
  })

  test('same words: on over a third of the rows and five at least', () => {
    const on = (rows: number, of: number) =>
      read({ words: 1, lists: [list({ rows: of, repeated: [{ text: 'Sonnet, medium', rows }] })] })
    expect(on(5, 14)).toMatchObject([{ rule: 'density/same-words', severity: 'P2' }])
    expect(on(5, 14)[0]?.defect).toContain("'Sonnet, medium' stands on 5 of 14 rows")
    expect(on(5, 15)).toEqual([])
    expect(on(4, 6)).toEqual([])
  })

  test('cut names: over a fifth cut, or one cut name no hover gives; never on a phone', () => {
    const cut = (n: number, bare: string[] = [], viewport: string = DESKTOP) =>
      read({ words: 1, lists: [list({ cut: n, bare, names: ['a'] })] }, {}, viewport)
    expect(cut(4)).toEqual([])
    expect(cut(5)).toMatchObject([{ rule: 'density/cut-names', severity: 'P2' }])
    expect(cut(1, ['a'])[0]?.defect).toContain("no hover gives 'a'")
    expect(cut(9, ['a'], PHONE)).toEqual([])
  })

  test('a page read at no 1800x1200 window says its words were not counted', async () => {
    const cwd = tmp()
    const pages = [{ ...page, viewport: '1280x800', density: { words: 900, lists: [] } }]
    writeFileSync(join(cwd, 'metrics.json'), JSON.stringify(metrics({ pages })))
    const lines: string[] = []
    expect(await detect(['--out', cwd], cwd, { log: (l) => void lines.push(l) })).toBe(0)
    expect(lines.join('\n')).toContain('words not counted')
  })
})

describe('detect command', () => {
  const setup = (m: ShotMetrics | string = metrics()) => {
    const cwd = tmp()
    const out = join(cwd, 'out')
    mkdirSync(out)
    writeFileSync(join(out, 'metrics.json'), typeof m === 'string' ? m : JSON.stringify(m))
    return { cwd, out }
  }
  const run = (flags: string[], cwd: string, n = 0) => {
    const lines: string[] = []
    return detect(flags, cwd, {
      now: () => new Date(Date.UTC(2026, 9, 18, 12, n)),
      log: (l) => void lines.push(l),
    }).then((code) => ({ code, text: lines.join('\n') }))
  }

  test('exits 0 on a clean round and writes detect.json only', async () => {
    const { cwd, out } = setup()
    const { code, text } = await run(['--out', out], cwd)
    expect(code).toBe(0)
    expect(text).toContain('[detect] no findings · ')
    const written = JSON.parse(readFileSync(join(out, 'detect.json'), 'utf8')) as {
      findings: unknown[]
      at: string
    }
    expect(written).toMatchObject({ findings: [], at: '2026-10-18T12:00:00.000Z' })
    expect(written).not.toHaveProperty('score')
    expect(existsSync(join(cwd, '.basalt'))).toBe(false)
  })

  test('lists an excluded subtree once a route, in the output and detect.json', async () => {
    const page = { route: '/draw', scheme: 'light', viewport: DESKTOP, overflowX: 0 } as const
    const pages = [
      { ...page, excluded: ['editor'] },
      { ...page, scheme: 'dark' as const, excluded: ['editor'] },
    ]
    const { cwd, out } = setup(metrics({ pages }))
    const { code, text } = await run(['--out', out], cwd)
    expect(code).toBe(0)
    expect(text).toContain('[detect] excluded from the measured checks: /draw editor')
    const written = JSON.parse(readFileSync(join(out, 'detect.json'), 'utf8')) as object
    expect(written).toMatchObject({ excluded: [{ route: '/draw', name: 'editor' }] })
  })

  test('lists a data-shot-short reason once a route, in the output and detect.json', async () => {
    const page = { route: '/mail', scheme: 'light', viewport: DESKTOP, overflowX: 0 } as const
    const pages = [
      { ...page, short: ['one mail'] },
      { ...page, scheme: 'dark' as const, short: ['one mail'] },
    ]
    const { cwd, out } = setup(metrics({ pages }))
    const { text } = await run(['--out', out], cwd)
    expect(text).toContain('[detect] declared short, no empty region inside: /mail one mail')
    const written = JSON.parse(readFileSync(join(out, 'detect.json'), 'utf8')) as object
    expect(written).toMatchObject({ short: [{ route: '/mail', name: 'one mail' }] })
  })

  test('the table says "all" only for a finding seen in every viewport and scheme', async () => {
    const over = { viewports: [DESKTOP, PHONE, '1024x768', '1280x800'] }
    const at = (scheme: 'light' | 'dark', viewport: string) =>
      anchor({ scheme, viewport, overlaps: ['a × b'] })
    const half = setup(metrics({ ...over, anchors: over.viewports.map((v) => at('light', v)) }))
    const some = (await run(['--out', half.out], half.cwd)).text
    expect(some).toContain(over.viewports.map((v) => `light/${v}`).join(','))
    expect(some).not.toMatch(/ all /)
    const full = setup(
      metrics({
        ...over,
        anchors: over.viewports.flatMap((v) => [at('light', v), at('dark', v)]),
      }),
    )
    expect((await run(['--out', full.out], full.cwd)).text).toMatch(/ all /)
  })

  test('P2 and P3 findings are listed but exit 0; a P1 exits 2', async () => {
    const polish = setup(metrics({ anchors: [anchor({ radius: 8.5 })] }))
    const p3 = await run(['--out', polish.out], polish.cwd)
    expect(p3.code).toBe(0)
    expect(p3.text).toContain('P3')
    expect(p3.text).toContain('craft-1/off-scale-radius')
    const lint = join(polish.cwd, 'lint.json')
    writeFileSync(
      lint,
      JSON.stringify({
        diagnostics: [{ code: 'basalt(card-inset)', severity: 'warning', filename: 'a.tsx' }],
      }),
    )
    expect((await run(['--out', polish.out, '--lint', lint], polish.cwd)).code).toBe(0)
    const p1 = setup(metrics({ anchors: [anchor({ overlaps: ['a × b'] })] }))
    expect((await run(['--out', p1.out], p1.cwd)).code).toBe(2)
  })

  test('exits 2 with findings in a compact table, content first', async () => {
    const { cwd, out } = setup(metrics({ anchors: [anchor({ radius: 10, emptyRatio: 0.5 })] }))
    const { code, text } = await run(['--out', out], cwd)
    expect(code).toBe(2)
    expect(text).toContain('craft-3/empty-region')
    expect(text).toContain('craft-1/off-scale-radius')
    expect(text.indexOf('craft-3/empty-region')).toBeLessThan(
      text.indexOf('craft-1/off-scale-radius'),
    )
    expect(text).not.toMatch(/[┌┬─│└┘├┤┼]/)
    expect(text).toContain('P1')
  })

  test('no anchor resolved: "nothing measured"', async () => {
    const { cwd, out } = setup(metrics({ anchors: [] }))
    const { code, text } = await run(['--out', out], cwd)
    expect(code).toBe(2)
    expect(text).toContain('nothing measured')
  })

  test('--facts without --out: the fact count alone, before any shot round, with no file', async () => {
    const cwd = tmp()
    const page = join(cwd, 'src/overview')
    mkdirSync(page, { recursive: true })
    writeFileSync(
      join(page, 'a.tsx'),
      'export const Page = () => (\n<p>Median one</p>\n<p>Median two</p>\n<p>Median three</p>\n<p>Median four</p>\n)\n',
    )
    // No .basalt/last-shot.json in cwd: the page has never been shot.
    const { code, text } = await run(['--facts', 'src/overview'], cwd)
    expect(code).toBe(0)
    expect(text).toContain('communication-5/repeated-word')
    expect(text).toContain(' · facts only')
    expect(text).toContain('src/overview')
    expect(existsSync(join(cwd, '.basalt'))).toBe(false)
    const err = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      expect((await run(['--facts', 'src/overview', '--lint', 'gone.json'], cwd)).code).toBe(1)
      expect(String(err.mock.calls[0]?.[0])).toContain('--lint needs a shot round')
      const out = join(cwd, 'out')
      expect((await run(['--facts', 'src/overview', '--out', out], cwd)).code).toBe(1)
      expect(String(err.mock.calls[1]?.[0])).toContain('drop --out to count the facts alone')
    } finally {
      err.mockRestore()
    }
  })

  test('--verdict writes the round into the page plan and keeps the exit code', async () => {
    const { cwd, out } = setup(metrics({ anchors: [anchor({ overlaps: ['a × b'] })] }))
    writeFileSync(join(cwd, 'plan.md'), '# Overview\n')
    const { code, text } = await run(['--out', out, '--verdict', 'plan.md'], cwd)
    expect(code).toBe(2)
    expect(text).toContain('[detect] verdict line -> plan.md')
    const round = '- 2026-10-18 out: detect P0 0, P1 1, P2 0, P3 0; '
    expect(readFileSync(join(cwd, 'plan.md'), 'utf8')).toBe(
      `# Overview\n\n## Shot rounds\n\n${round}reviewer not run\n`,
    )
    writeFileSync(
      join(out, 'last.json'),
      JSON.stringify({ version: 1, degraded: false, counts: { P0: 0, P1: 2 } }),
    )
    await run(['--out', out, '--verdict', 'plan.md'], cwd)
    expect(readFileSync(join(cwd, 'plan.md'), 'utf8')).toBe(
      `# Overview\n\n## Shot rounds\n\n${round}reviewer P1 2\n`,
    )
  })

  test('--verdict: no round, no page plan or a broken last.json exits 1', async () => {
    const { cwd, out } = setup()
    mkdirSync(join(cwd, 'page'))
    writeFileSync(join(cwd, 'plan.md'), '# Overview\n')
    const err = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      expect((await run(['--facts', 'page', '--verdict', 'plan.md'], cwd)).code).toBe(1)
      expect(String(err.mock.calls[0]?.[0])).toContain('--verdict needs a shot round')
      expect((await run(['--out', out, '--verdict', 'gone.md'], cwd)).code).toBe(1)
      expect(existsSync(join(cwd, 'gone.md'))).toBe(false)
      writeFileSync(join(out, 'last.json'), '{}')
      expect((await run(['--out', out, '--verdict', 'plan.md'], cwd)).code).toBe(1)
      expect(readFileSync(join(cwd, 'plan.md'), 'utf8')).toBe('# Overview\n')
    } finally {
      err.mockRestore()
    }
  })

  test('--facts on a file-routed page: that one .tsx file, not its sibling routes', async () => {
    const cwd = tmp()
    const routes = join(cwd, 'src/routes')
    mkdirSync(routes, { recursive: true })
    const said = (word: string): string =>
      `export const Page = () => (\n<p>${word} one</p>\n<p>${word} two</p>\n<p>${word} three</p>\n<p>${word} four</p>\n)\n`
    writeFileSync(join(routes, 'slo.tsx'), said('Median'))
    writeFileSync(join(routes, 'runs.tsx'), said('Cadence'))
    const { code, text } = await run(['--facts', 'src/routes/slo.tsx'], cwd)
    expect(code).toBe(0)
    expect(text).toContain("'median'")
    expect(text).not.toContain("'cadence'")
  })

  test('--facts beside metrics.json: its P2 findings join the round', async () => {
    const { cwd, out } = setup()
    mkdirSync(join(cwd, 'page'))
    writeFileSync(
      join(cwd, 'page/a.tsx'),
      '<p>Median one</p>\n<p>Median two</p>\n<p>Median three</p>\n<p>Median four</p>\n',
    )
    const { code, text } = await run(['--out', out, '--facts', 'page'], cwd)
    expect(code).toBe(0)
    expect(text).toContain('1 findings (P2 1)')
  })

  test('a positional is refused with the --out form', async () => {
    const { cwd } = setup()
    const err = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      expect((await run(['before'], cwd)).code).toBe(1)
      expect(String(err.mock.calls[0]?.[0])).toContain('--out before')
    } finally {
      err.mockRestore()
    }
  })

  test('exit 1: missing or unreadable metrics.json writes nothing', async () => {
    const cwd = tmp()
    const out = join(cwd, 'nope')
    const err = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const missing = await run(['--out', out], cwd)
      expect(missing.code).toBe(1)
      expect(existsSync(join(out, 'detect.json'))).toBe(false)
      const bad = setup('{ not json')
      expect((await run(['--out', bad.out], bad.cwd)).code).toBe(1)
      const wrong = setup('{"version":2}')
      expect((await run(['--out', wrong.out], wrong.cwd)).code).toBe(1)
    } finally {
      err.mockRestore()
    }
  })

  test('--lint reads an oxlint JSON report; a bad file is exit 1', async () => {
    const { cwd, out } = setup()
    const lint = join(cwd, 'lint.json')
    writeFileSync(
      lint,
      JSON.stringify({
        diagnostics: [
          {
            message: 'm',
            code: 'basalt(card-inset)',
            severity: 'error',
            filename: 'a.tsx',
            labels: [{ span: { line: 1, column: 2 } }],
          },
        ],
      }),
    )
    const found = await run(['--out', out, '--lint', lint], cwd)
    expect(found.code).toBe(2)
    expect(found.text).toContain('lint/basalt/card-inset')
    const err = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      writeFileSync(lint, 'nope')
      expect((await run(['--out', out, '--lint', lint], cwd)).code).toBe(1)
      expect((await run(['--out', out, '--lint', join(cwd, 'gone.json')], cwd)).code).toBe(1)
    } finally {
      err.mockRestore()
    }
  })

  test('--lint names a file the same as a plain path when oxlint printed a file URL', async () => {
    const { cwd, out } = setup()
    mkdirSync(join(cwd, 'src'))
    writeFileSync(join(cwd, 'src', 'a.tsx'), '')
    const lint = join(cwd, 'lint.json')
    const report = (filename: string) =>
      JSON.stringify({
        diagnostics: [
          {
            message: 'm',
            code: 'basalt(card-inset)',
            severity: 'error',
            filename,
            labels: [{ span: { line: 3, column: 5 } }],
          },
        ],
      })
    const findingsOf = () =>
      (JSON.parse(readFileSync(join(out, 'detect.json'), 'utf8')) as { findings: Finding[] })
        .findings
    writeFileSync(lint, report('src/a.tsx'))
    expect((await run(['--out', out, '--lint', lint], cwd)).code).toBe(2)
    const plain = findingsOf()
    writeFileSync(lint, report(pathToFileURL(join(cwd, 'src', 'a.tsx')).href))
    expect((await run(['--out', out, '--lint', lint], cwd, 1)).code).toBe(2)
    expect(findingsOf()).toEqual(plain)
    expect(plain).toContainEqual(
      expect.objectContaining({ anchor: 'src/a.tsx', cite: 'src/a.tsx:3:5' }),
    )
  })

  test('--lint names a file that is gone by its path, without a crash', async () => {
    const { cwd, out } = setup()
    mkdirSync(join(cwd, 'src'))
    const lint = join(cwd, 'lint.json')
    writeFileSync(
      lint,
      JSON.stringify({
        diagnostics: [
          {
            message: 'm',
            code: 'basalt(card-inset)',
            severity: 'error',
            filename: pathToFileURL(join(cwd, 'src', 'gone.tsx')).href,
            labels: [{ span: { line: 1, column: 1 } }],
          },
        ],
      }),
    )
    expect((await run(['--out', out, '--lint', lint], cwd)).code).toBe(2)
    const findings = (
      JSON.parse(readFileSync(join(out, 'detect.json'), 'utf8')) as {
        findings: Finding[]
      }
    ).findings
    expect(findings).toContainEqual(expect.objectContaining({ anchor: 'src/gone.tsx' }))
  })

  test('--lint keeps a diagnostic whose file name is not a string', async () => {
    const { cwd, out } = setup()
    const lint = join(cwd, 'lint.json')
    writeFileSync(
      lint,
      JSON.stringify({
        diagnostics: [
          {
            message: 'm',
            code: 'basalt(card-inset)',
            severity: 'error',
            filename: null,
            labels: [{ span: { line: 1, column: 1 } }],
          },
        ],
      }),
    )
    expect((await run(['--out', out, '--lint', lint], cwd)).code).toBe(2)
    const findings = (
      JSON.parse(readFileSync(join(out, 'detect.json'), 'utf8')) as {
        findings: Finding[]
      }
    ).findings
    expect(findings).toContainEqual(expect.objectContaining({ anchor: '?' }))
  })

  test('without --out it follows .basalt/last-shot.json', async () => {
    const cwd = tmp()
    const named = join(cwd, 'shots-2')
    mkdirSync(named, { recursive: true })
    writeFileSync(join(named, 'metrics.json'), JSON.stringify(metrics()))
    mkdirSync(join(cwd, '.basalt'))
    writeFileSync(join(cwd, '.basalt/last-shot.json'), JSON.stringify({ out: 'shots-2', round: 2 }))
    expect((await run([], cwd)).code).toBe(0)
    expect(existsSync(join(named, 'detect.json'))).toBe(true)
  })

  test('without --out and without last-shot.json it exits 1 naming the file', async () => {
    const cwd = tmp()
    const err: string[] = []
    const spy = spyOn(console, 'error').mockImplementation((l: string) => void err.push(l))
    try {
      expect((await run([], cwd)).code).toBe(1)
      expect(err.join('\n')).toContain('last-shot.json')
    } finally {
      spy.mockRestore()
    }
  })

  test('an unknown flag is exit 1', async () => {
    const { cwd } = setup()
    const err = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      expect((await run(['--nope'], cwd)).code).toBe(1)
    } finally {
      err.mockRestore()
    }
  })

  test('is reached as `shot detect`; its out dir is no fresh --out for the next shot', async () => {
    const { cwd, out } = setup()
    const rel = 'out'
    const lines: string[] = []
    const code = await shot(['detect', '--out', rel], cwd, { log: (l) => void lines.push(l) })
    expect(code).toBe(0)
    expect(existsSync(join(out, 'detect.json'))).toBe(true)
    // The dir exists, so planOut refuses it: every round writes to a fresh one.
    expect(() => planOut(cwd, rel)).toThrow('exists already')
  })
})

describe('the content rubric of a site round', () => {
  const prose = anchor({
    name: 'article-1',
    fontSizes: [11, 14, 16, 20, 24, 30, 38],
    figureSizes: [18, 30, 48],
    emptyRatio: 0.6,
  })
  const rules = (m: ShotMetrics): string[] => detectFindings(m).map((f) => f.rule)

  test('an app round caps the type sizes and the empty region', () => {
    const found = rules(metrics({ anchors: [prose], shots: [okShot({ name: 'article-1' })] }))
    expect(found).toContain('craft-2/font-sizes')
    expect(found).toContain('craft-3/empty-region')
  })

  test('a content round holds neither on prose, and every other rule still runs', () => {
    const found = rules(
      metrics({
        rubric: 'content',
        anchors: [prose, anchor({ name: 'section-1', overlaps: ['p × h2'] })],
        shots: [okShot({ name: 'article-1' })],
      }),
    )
    expect(found).not.toContain('craft-2/font-sizes')
    expect(found).not.toContain('craft-3/empty-region')
    expect(found).toContain('craft-6/overlap')
  })

  test('a content round steps nested radius only where the corners meet', () => {
    const well = (inset: number) => {
      const padding = { top: inset, right: inset, bottom: inset, left: inset }
      const nested = [
        { path: 'div.well', radius: 8, padding, parent: null },
        { path: 'div.well > figure', radius: 8, padding, parent: 0 },
      ]
      return metrics({ rubric: 'content', anchors: [anchor({ radius: 12, padding, nested })] })
    }
    expect(rules(well(12))).not.toContain('craft-1/nested-radius-step')
    expect(rules(well(4))).toContain('craft-1/nested-radius-step')
    const { rubric: _, ...app } = well(12)
    expect(rules(app)).toContain('craft-1/nested-radius-step')
  })
})

describe('detectFindings on the live window of --film', () => {
  const filmed = (live?: FilmLive): FilmRoute => ({
    route: '/',
    frames: [],
    animations: [],
    timeFramesDistinct: 6,
    scrollFramesMoved: 4,
    scrollLinkedMoved: 2,
    ...(live && { live }),
  })
  const findingsOf = (live?: FilmLive): Finding[] =>
    detectFindings(metrics({ film: [filmed(live)] }))
  const frames = (...hashes: string[]): FilmLive['frames'] =>
    hashes.map((hash, i) => ({ at: [0, 1000, 2500, 5000][i]!, file: 'film/x.png', hash }))

  test('a picture that is the same in all four live frames is a still-picture finding, P2', () => {
    const found = findingsOf({ picture: 'div', frames: frames('a', 'a', 'a', 'a'), jumps: [] })
    expect(found.map((f) => [f.rule, f.severity])).toEqual([['motion-1/still-picture', 'P2']])
  })

  test('a picture that changes, or a page with no tagged picture, is clean', () => {
    expect(findingsOf({ picture: 'div', frames: frames('a', 'a', 'b', 'b'), jumps: [] })).toEqual(
      [],
    )
    expect(findingsOf({ picture: null, frames: [], jumps: [] })).toEqual([])
  })

  test('a layout shift of 0.01 or more with no input is a jump, P1, naming the node and the time', () => {
    const found = findingsOf({
      picture: 'div',
      frames: frames('a', 'b', 'c', 'd'),
      jumps: [
        { at: 1010, value: 0.04, node: 'section#hero' },
        { at: 2000, value: 0.004, node: 'p' },
      ],
    })
    expect(found.map((f) => f.rule)).toEqual(['motion-2/jump'])
    expect(found[0]?.severity).toBe('P1')
    expect(found[0]?.defect).toContain('section#hero')
    expect(found[0]?.defect).toContain('1010 ms')
  })

  test('a film with no live window is clean', () => {
    expect(findingsOf()).toEqual([])
  })
})

describe('detectFindings on paired states (craft-6/box-moved)', () => {
  const [REST, OPEN] = ['/overview', '/overview?panel=open']
  const pair = { name: 'panel-open', route: OPEN, from: REST }
  const at = (left: number, top: number, width = 300): Partial<AnchorMetrics> => ({
    at: { left, top },
    box: { width, height: 120 },
  })
  const round = (
    rest: Partial<AnchorMetrics>,
    open: Partial<AnchorMetrics>,
    extra = {},
  ): ShotMetrics =>
    metrics({
      routes: [REST, OPEN],
      pairs: [pair],
      anchors: [anchor({ route: REST, ...rest }), anchor({ route: OPEN, ...open })],
      ...extra,
    })

  test('a box 6 px lower in the paired state is one P2 finding that names the pair and the distance', () => {
    const f = detectFindings(round(at(24, 100), at(24, 106)))
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({
      rule: 'craft-6/box-moved',
      severity: 'P2',
      layer: 'layout',
      anchor: 'card',
      route: OPEN,
    })
    expect(f[0]?.defect).toContain("'card' moves 6 px (top)")
    expect(f[0]?.defect).toContain(REST)
    expect(f[0]?.defect).toContain('panel-open')
    expect(f[0]?.where).toEqual([`light/${DESKTOP}`])
  })

  test('a width change names the width and several axes join in one finding', () => {
    const f = detectFindings(round(at(24, 100, 300), at(30, 100, 260)))
    expect(f).toHaveLength(1)
    expect(f[0]?.defect).toContain('6 px (left), 40 px (width)')
  })

  test('a move of 1 px or exactly 2 px reads clean', () => {
    expect(detectFindings(round(at(24, 100), at(24, 101)))).toEqual([])
    expect(detectFindings(round(at(24, 100), at(26, 100)))).toEqual([])
  })

  test('a taller box is not a move: height is not compared', () => {
    const grown = { ...at(24, 100), box: { width: 300, height: 400 } }
    expect(detectFindings(round(at(24, 100), grown))).toEqual([])
  })

  test('the same move in both schemes is one finding listing both', () => {
    const m = round(at(24, 100), at(24, 110))
    const dark = (a: AnchorMetrics): AnchorMetrics => ({ ...a, scheme: 'dark' })
    const f = detectFindings({ ...m, anchors: [...m.anchors, ...m.anchors.map(dark)] })
    expect(f).toHaveLength(1)
    expect(f[0]?.where).toEqual([`light/${DESKTOP}`, `dark/${DESKTOP}`])
  })

  test('an anchor measured on one route only, or on another viewport, is not compared', () => {
    const m = round(at(24, 100), { ...at(24, 200), name: 'other' })
    expect(detectFindings(m)).toEqual([])
    const phone = round(at(24, 100), { ...at(24, 200), viewport: PHONE })
    expect(detectFindings(phone)).toEqual([])
  })

  test('metrics with no pairs, with no from reading, or written before `at` read clean', () => {
    const moved = round(at(24, 100), at(24, 200))
    const { pairs: _pairs, ...unpaired } = moved
    expect(detectFindings(unpaired)).toEqual([])
    expect(detectFindings({ ...moved, pairs: [{ ...pair, from: '/missing' }] })).toEqual([])
    expect(detectFindings(round({}, {}))).toEqual([])
  })
})
