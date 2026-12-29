/**
 * OrderGraph in real Chrome: plans of 5, 17 and 98 steps at 1550, 1140, 700 and 358 px. Where the
 * columns fit, no box overlaps another, no line runs through a name and the deciding chain is drawn;
 * at 358 every plan is the list with one line for that chain; 98 steps are folded into chapters that
 * open in place; no name is cut and nothing scrolls sideways. Axe clean.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import { axeViolations } from '../browser/axe'
import {
  CLOSE_BUDGET_MS,
  closeLayoutSuite,
  compileFixtureDocument,
  expectNoHorizontalOverflow,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = import.meta.dirname
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide', width: 1600, height: 1000 }
const PHONE: Viewport = { name: 'phone', width: 390, height: 844 }
const WIDTHS = [1550, 1140, 700, 358] as const
const COUNTS = [5, 17, 98] as const

let documentPath = ''
let axeSource = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'order-graph',
      css: join(FIXTURE_DIR, 'order-graph.css'),
      entry: join(FIXTURE_DIR, 'order-graph-fixture.tsx'),
    }),
  )
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-slot="order-step"]')
  await page.settle()
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  await page.settle()
  return page
}

const probe = (page: LayoutPage, id: string) =>
  page.raw.evaluate((testid) => {
    const root = document.querySelector(`[data-testid="${testid}"]`)!
    const rect = (el: Element) => el.getBoundingClientRect()
    const hit = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 0.5 &&
      b.left < a.right - 0.5 &&
      a.top < b.bottom - 0.5 &&
      b.top < a.bottom - 0.5
    const steps = [...root.querySelectorAll<HTMLElement>('[data-slot="order-step"]')]
    const boxes = steps.map(rect)
    const overlaps = boxes.flatMap((a, i) =>
      boxes.slice(i + 1).flatMap((b, j) => (hit(a, b) ? [`${i}/${i + 1 + j}`] : [])),
    )
    // The words of every box, line by line.
    const words = [...root.querySelectorAll('[data-slot="order-step"] [aria-hidden="true"] > span')]
      .flatMap((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return [...range.getClientRects()]
      })
      .filter((r) => r.width > 1)
    let crossed = 0
    const paths = [...root.querySelectorAll<SVGPathElement>('[data-slot="order-edge"] path')]
    for (const path of paths) {
      const matrix = path.getScreenCTM()!
      const length = path.getTotalLength()
      for (let at = 0; at <= length; at += 3) {
        const p = path.getPointAtLength(at).matrixTransform(matrix)
        if (
          words.some(
            (r) => p.x > r.left + 1 && p.x < r.right - 1 && p.y > r.top + 2 && p.y < r.bottom - 2,
          )
        ) {
          crossed++
          break
        }
      }
    }
    const notes = [...root.querySelectorAll('[data-slot="order-note"]')].map(rect)
    const touched = notes.filter((note) => words.some((word) => hit(note, word))).length
    const names = [...root.querySelectorAll<HTMLElement>('[data-slot="order-name"]')]
    const frame = rect(root)
    return {
      columns: root.querySelector('[data-slot="order-columns"]') !== null,
      steps: steps.length,
      edges: paths.length / 2,
      chainEdges: root.querySelectorAll('[data-slot="order-edge"][data-chain]').length,
      chainLine: root.querySelectorAll('[data-slot="order-chain-line"]').length,
      overlaps,
      crossed,
      touched,
      notes: notes.length,
      outside: names.filter((n) => rect(n).right > frame.right + 1).length,
    }
  }, id)

layout('OrderGraph', () => {
  test('5, 17 and 98 steps: no overlap, no line through a name, nothing cut', async () => {
    const page = await open(WIDE)
    for (const count of COUNTS) {
      for (const width of WIDTHS) {
        const id = `og-${count}-${width}`
        const m = await probe(page, id)
        expect({ id, overlaps: m.overlaps, crossed: m.crossed, outside: m.outside }).toEqual({
          id,
          overlaps: [],
          crossed: 0,
          outside: 0,
        })
        expect({ id, touched: m.touched }).toEqual({ id, touched: 0 })
        if (id === 'og-17-1550') expect(m.notes).toBeGreaterThan(0)
        if (width === 358) expect({ id, columns: m.columns }).toEqual({ id, columns: false })
        if (m.columns) expect(m.chainEdges).toBeGreaterThan(0)
        else expect(m.chainLine).toBeGreaterThan(1)
        if (count === 98) expect(m.steps).toBeLessThan(40)
        else expect(m.steps).toBe(count)
      }
    }
    for (const id of ['og-5-1550', 'og-5-700', 'og-17-1550', 'og-98-1550']) {
      expect({ id, columns: (await probe(page, id)).columns }).toEqual({ id, columns: true })
    }
  })

  test('a chapter opens in place and closes again, in columns and in the list', async () => {
    const page = await open(WIDE)
    for (const width of [1550, 358]) {
      const root = page.raw.locator(`[data-testid="og-98-${width}"]`)
      const chapter = root.getByRole('button', { name: /^Charts/ })
      await chapter.click()
      await page.settle()
      expect(await chapter.getAttribute('aria-expanded')).toBe('true')
      expect(
        await root.locator('[data-slot="order-chapter"] [data-slot="order-step"]').count(),
      ).toBe(17)
      const m = await probe(page, `og-98-${width}`)
      expect({ overlaps: m.overlaps, crossed: m.crossed, outside: m.outside }).toEqual({
        overlaps: [],
        crossed: 0,
        outside: 0,
      })
      await chapter.click()
      await page.settle()
      expect(await root.locator('[data-slot="order-chapter"]').count()).toBe(0)
    }
  })

  test('pointing at a step lights what it waits for and what waits for it', async () => {
    const page = await open(WIDE)
    const root = page.raw.locator('[data-testid="og-17-1550"]')
    await root.locator('[data-slot="order-step"][data-id="s5"]').hover()
    const lit = await root.locator('[data-slot="order-step"][data-lit]').count()
    expect(lit).toBeGreaterThan(1)
    expect(lit).toBeLessThan(17)
  })

  test('390: every plan reads as a list and nothing scrolls sideways', async () => {
    const page = await open(PHONE)
    expect(await page.raw.locator('[data-slot="order-columns"]').count()).toBe(0)
    expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the order graphs', PHONE)
  })

  test('axe clean', async () => {
    const page = await open(WIDE)
    const violations = await axeViolations(page, axeSource)
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160)}`)).toEqual([])
  })
})
