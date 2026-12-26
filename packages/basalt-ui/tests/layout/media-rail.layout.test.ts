/**
 * The media-rail recipe (Issue 4926) holds one height in `loading`, `empty`, `error` and `ready`
 * (drift <= 2 px, a classic scrollbar's track included) at 390 and 1800, names none, scrolls sideways
 * without widening the page, and shows a card the keyboard reaches whole.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const VIEWPORTS: readonly Viewport[] = [
  { name: 'desktop 1800', width: 1800, height: 1200 },
  { name: 'phone 390', width: 390, height: 844 },
]
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const DRIFT_PX = 2
const FIXTURE = '../../../../apps/playground/src/recipes/media-rail-fixture.tsx'

let documentPath = ''

beforeAll(async () => {
  if (!ready) return
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'media-rail',
      css: join(import.meta.dirname, 'media-rail.css'),
      entry: join(import.meta.dirname, FIXTURE),
      plugins: [basaltSource],
    }),
  )
})

layout('the media-rail recipe holds its height in every phase', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.name}: four phases, one height, whole cards`, async () => {
      const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
      await page.raw.waitForSelector('[data-rail="ready"] a')
      const probe = await page.raw.evaluate((screen) => {
        // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page
        const rail = (name: string): HTMLElement =>
          document.querySelector<HTMLElement>(`[data-rail="${name}"]`)!
        // `[data-phase]`: the unseen sizer row before it is a scroll area of skeleton cards too.
        const scroller = rail('ready').querySelector<HTMLElement>(
          '[data-phase] [data-slot="scroll-area"]',
        )!
        const cards = [...scroller.querySelectorAll<HTMLElement>('[data-slot="card"]')]
        const box = scroller.getBoundingClientRect()
        const first = cards[0]!.getBoundingClientRect()
        return {
          heights: Object.fromEntries(
            ['loading', 'empty', 'error', 'ready'].map((n) => [
              n,
              rail(n).getBoundingClientRect().height,
            ]),
          ),
          phases: ['loading', 'empty', 'error', 'ready'].map(
            (n) => rail(n).querySelector<HTMLElement>('[data-phase]')!.dataset['phase'],
          ),
          links: cards.filter((c) => c.querySelector('a') !== null).length,
          cardHeights: cards.map((c) => c.getBoundingClientRect().height),
          skeletonHeight: rail('loading')
            .querySelector('[data-phase] [data-slot="card"]')!
            .getBoundingClientRect().height,
          ringRoom: Math.min(first.left - box.left, first.top - box.top, box.bottom - first.bottom),
          scrolls: scroller.scrollWidth > scroller.clientWidth + 1,
          pageOverflows: document.documentElement.scrollWidth > screen,
          sizer: getComputedStyle(rail('empty').querySelector('[data-slot="scroll-area"]')!)
            .visibility,
        }
      }, page.viewport.width)

      expect(probe.phases).toEqual(['loading', 'empty', 'error', 'ready'])
      for (const [name, height] of Object.entries(probe.heights)) {
        expect(
          Math.abs(height - probe.heights['loading']!),
          `${name} ${height} vs loading ${probe.heights['loading']}`,
        ).toBeLessThanOrEqual(DRIFT_PX)
      }
      expect(probe.links, 'the probe reads the ready cards').toBe(14)
      for (const height of probe.cardHeights) {
        expect(Math.abs(height - probe.skeletonHeight)).toBeLessThanOrEqual(DRIFT_PX)
      }
      expect(probe.ringRoom, 'room for the ring').toBeGreaterThanOrEqual(1)
      expect(probe.scrolls).toBe(true)
      expect(probe.pageOverflows).toBe(false)
      expect(probe.sizer, 'the sizer row is unseen').toBe('hidden')

      await page.raw.focus('[data-rail="ready"] a[href="#item-0"]')
      // Every stop, not only the last: a card that only peeks must be scrolled in whole.
      for (let i = 1; i < 14; i++) {
        await page.raw.keyboard.press('Tab')
        const focused = await page.raw.evaluate(() => {
          const link = document.activeElement!
          const card = link.closest('[data-slot="card"]')!.getBoundingClientRect()
          const box = link.closest('[data-slot="scroll-area"]')!.getBoundingClientRect()
          return {
            href: link.getAttribute('href'),
            cut: Math.max(box.left - card.left, card.right - box.right),
          }
        })
        expect(focused.href).toBe(`#item-${i}`)
        expect(focused.cut, `card ${i} is whole`).toBeLessThanOrEqual(0.5)
      }
    })
  }
})
