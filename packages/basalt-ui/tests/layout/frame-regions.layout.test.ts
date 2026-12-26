/**
 * Frame regions (reach-frame): a `DataPanel` with counted tabs, a stat strip, a chart pane and a status
 * footer, and a `ChartCard` with tabs, a figure, a strip and a legend in its footer, keep their geometry
 * in every phase. Loading, empty and error frames are as tall as the ready one, and each region starts
 * at the same offset from the frame's top, at 1800 and at 390 px.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  PHONE,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'frame-regions',
      css: join(FIXTURE_DIR, 'frame-regions.css'),
      entry: join(FIXTURE_DIR, 'frame-regions-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="chart-ready"] [data-slot="card-strip"]')
  await page.settle()
  return page
}

const PHASES = ['ready', 'loading', 'empty', 'error'] as const
const REGIONS = [
  'card-band',
  'card-tabs',
  'card-strip',
  'data-panel-pane',
  'chart-figure',
  'data-panel-footer',
  'chart-footer',
] as const

/** Per frame and phase: the frame's height and each region's top and height, from the frame's top. */
const geometry = (page: LayoutPage): Promise<Record<string, Record<string, number>>> =>
  page.raw.evaluate(
    ({ phases, regions }) => {
      const out: Record<string, Record<string, number>> = {}
      for (const frame of ['panel', 'chart']) {
        for (const phase of phases) {
          const root = document.querySelector(`[data-testid="${frame}-${phase}"]`)
          if (root === null) continue
          const top = root.getBoundingClientRect().top
          const row: Record<string, number> = { height: root.getBoundingClientRect().height }
          for (const region of regions) {
            const el = root.querySelector(`[data-slot="${region}"]`)
            if (el === null) continue
            const box = el.getBoundingClientRect()
            row[`${region} top`] = Math.round((box.top - top) * 2) / 2
            row[`${region} height`] = Math.round(box.height * 2) / 2
          }
          out[`${frame}-${phase}`] = row
        }
      }
      return out
    },
    { phases: PHASES, regions: REGIONS },
  )

layout('frame regions keep their geometry in every phase', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`loading, empty and error frames match the ready frame at ${viewport.width}px`, async () => {
      const g = await geometry(await open(viewport))
      const off: string[] = []
      for (const frame of ['panel', 'chart']) {
        const base = g[`${frame}-ready`]
        expect(base).toBeDefined()
        for (const phase of PHASES.slice(1)) {
          const row = g[`${frame}-${phase}`] ?? {}
          for (const [key, value] of Object.entries(base!)) {
            if (Math.abs((row[key] ?? -1) - value) >= 0.5)
              off.push(`${frame} ${phase} ${key}: ${row[key]} against ready ${value}`)
          }
        }
      }
      expect(off).toEqual([])
    })
  }
})
