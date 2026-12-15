/**
 * v3 charts, kinds (docs/v3/concepts/charts-cards-kanban.md section 9): `Lines`, `Bars`,
 * `CartesianChart` and `selection` in real Chrome at 1440, 768, 390 and 320. Asserted here because
 * happy-dom has no geometry: nothing pushes the page sideways, axe finds nothing serious or critical
 * in either color scheme, every plot has a real box, the opt-in table is out of sight but in the
 * tree, and a click or Enter on a point selects it.
 *
 * The page is the gallery story `charts-kinds` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440, PHONE, PHONE_SMALL, TABLET_768 } from './shared'
import type { Viewport } from './shared'

const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_SMALL]

async function open(viewport: Viewport, scheme?: 'dark'): Promise<LayoutPage> {
  const page = await openStory('charts-kinds', viewport, 'reduce')
  await page.raw.waitForSelector('[data-testid="ck-select"] svg')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

const IDS = ['ck-lines', 'ck-bars', 'ck-mixed', 'ck-select'] as const
type AxeResult = { violations: { id: string; impact: string; nodes: { html: string }[] }[] }

describe('Lines, Bars and CartesianChart', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('nothing pushes the page sideways', async () => {
        const page = await open(viewport)
        const { scrollWidth } = await page.raw.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
        }))
        expect(scrollWidth).toBeLessThanOrEqual(page.viewport.width)
      })

      test('every plot has a real box inside its section', async () => {
        const page = await open(viewport)
        const boxes = await page.raw.evaluate(
          (ids) => {
            return ids.map((id) => {
              const section = document
                .querySelector(`[data-testid="${id}"]`)!
                .getBoundingClientRect()
              const svg = document
                .querySelector(`[data-testid="${id}"] svg`)!
                .getBoundingClientRect()
              return { id, w: svg.width, h: svg.height, within: svg.right <= section.right + 0.5 }
            })
          },
          [...IDS],
        )
        for (const box of boxes) {
          expect(box.w, `${box.id} width`).toBeGreaterThan(100)
          expect(box.h, `${box.id} height`).toBeGreaterThan(100)
          expect(box.within, `${box.id} stays inside`).toBe(true)
        }
      })

      for (const scheme of [undefined, 'dark'] as const) {
        test(`axe finds nothing serious or critical${scheme ? ` in ${scheme}` : ''}`, async () => {
          const page = await open(viewport, scheme)
          await page.raw.addScriptTag({ content: axeSource })
          const violations = await page.raw.evaluate(async () => {
            const axe = (window as unknown as { axe: { run: () => Promise<AxeResult> } }).axe
            const result = await axe.run()
            return result.violations
              .filter((v) => v.impact === 'serious' || v.impact === 'critical')
              .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`)
          })
          expect(violations).toEqual([])
        })
      }
    })
  }

  describe('table and selection, desktop', () => {
    test('the opt-in table is in the tree, out of sight, with one row per day', async () => {
      const page = await open(DESKTOP_1440)
      const table = await page.raw.evaluate(() => {
        const el = document.querySelector('[data-testid="ck-lines"] table')!
        const r = el.closest('[data-basalt-chart-table-box]')!.getBoundingClientRect()
        return { rows: el.querySelectorAll('tbody tr').length, w: r.width, h: r.height }
      })
      expect(table.rows).toBe(30)
      expect(table.w).toBeLessThanOrEqual(1)
      expect(table.h).toBeLessThanOrEqual(1)
    })

    const log = (page: LayoutPage): Promise<string> =>
      page.raw.evaluate(() => document.querySelector('[data-testid="ck-log"]')!.textContent ?? '')

    test('a click on a point selects its datum', async () => {
      const page = await open(DESKTOP_1440)
      // The page is taller than the viewport: bring the chart into view before pointing at it.
      const at = await page.raw.evaluate(() => {
        const svg = document.querySelector('[data-testid="ck-select"] svg')!
        svg.scrollIntoView({ block: 'center' })
        const r = svg.getBoundingClientRect()
        return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, w: r.width }
      })
      await page.raw.mouse.move(at.x - 20, at.y)
      await page.raw.mouse.move(at.x, at.y)
      await page.settle()
      await page.raw.mouse.click(at.x, at.y)
      await page.settle()
      expect(await log(page)).not.toBe('picked:none')
    })

    test('Enter on the focused point selects it', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.focus('[data-testid="ck-select"] svg')
      await page.raw.keyboard.press('ArrowRight')
      await page.raw.keyboard.press('Enter')
      await page.settle()
      expect(await log(page)).not.toBe('picked:none')
    })
  })
})
