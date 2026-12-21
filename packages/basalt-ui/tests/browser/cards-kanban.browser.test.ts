/**
 * `KanbanCard` and the board recipe in real Chrome at 1800x1200 and 390x844 (docs/v3/issues/g1/
 * v3-cards-3-kanban.json). Geometry happy-dom cannot hold: the age and the menu never overlap
 * (they swap on a fine pointer, sit side by side on a coarse one), the menu is visible on coarse
 * without hover, a card is two tab stops, its focus ring paints, one board column below
 * `@regular`, a virtualised Done column, a menu that opens and returns focus, a native drag between
 * columns on the shipped engine, no sideways scroll, and axe.
 *
 * The page is the gallery story `cards-kanban` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { expectNoHorizontalOverflow, openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }

async function open(viewport: Viewport, scheme: 'light' | 'dark'): Promise<LayoutPage> {
  const page = await openStory(
    'cards-kanban',
    viewport,
    'reduce',
    viewport === PHONE ? 'coarse' : 'fine',
  )
  await page.raw.waitForSelector('[data-slot="kanban-card"]')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

const SOLO = '[data-testid="kb-solo"]'
/** The opacity of the menu button's wrapper, which is what hides it at rest. */
const opacityOf = async (page: LayoutPage, selector: string): Promise<number> =>
  page.raw.evaluate((sel) => {
    const wrapper = document.querySelector(sel)?.parentElement
    return wrapper ? Number.parseFloat(getComputedStyle(wrapper).opacity) : Number.NaN
  }, selector)

/** The part of the trail that can be seen: a box with no opacity is not a collision. */
async function visibleBoxes(
  page: LayoutPage,
): Promise<{ age: DOMRect | null; menu: DOMRect | null }> {
  return page.raw.evaluate((solo) => {
    const rectOf = (sel: string): DOMRect | null => {
      const el = document.querySelector(`${solo} ${sel}`)
      if (!el) return null
      let node: Element | null = el
      while (node && node !== document.body) {
        if (Number.parseFloat(getComputedStyle(node).opacity) < 0.05) return null
        node = node.parentElement
      }
      return el.getBoundingClientRect()
    }
    return { age: rectOf('[data-slot="kanban-age"]'), menu: rectOf('[data-slot="kanban-menu"]') }
  }, SOLO)
}

const intersects = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

describe('KanbanCard and Board', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const viewport of [DESKTOP, PHONE]) {
      const coarse = viewport === PHONE
      describe(`${viewport.name}, ${scheme}`, () => {
        test('the age and the menu never overlap, and the menu shows on coarse without hover', async () => {
          const page = await open(viewport, scheme)
          const rest = await visibleBoxes(page)
          expect(rest.age, 'age is visible at rest').not.toBeNull()
          if (coarse) {
            expect(rest.menu, 'the menu is visible on coarse without hover').not.toBeNull()
            expect(intersects(rest.age!, rest.menu!)).toBe(false)
            expect(rest.menu!.width).toBeGreaterThanOrEqual(43.5)
            expect(rest.menu!.height).toBeGreaterThanOrEqual(43.5)
            return
          }
          expect(rest.menu, 'the menu is hidden at rest on a fine pointer').toBeNull()
          await page.raw.hover(`${SOLO} [data-slot="kanban-card"]`)
          const hovered = await visibleBoxes(page)
          expect(hovered.menu, 'the menu shows on hover').not.toBeNull()
          expect(hovered.age, 'the age gives way to it').toBeNull()
          await page.raw.mouse.move(0, 0)
          await page.raw.focus(`${SOLO} [data-slot="kanban-menu"]`)
          const focused = await visibleBoxes(page)
          expect(focused.menu, 'the menu shows on focus').not.toBeNull()
          expect(focused.age, 'the age gives way on focus').toBeNull()
        })

        test('showing the actions on a fine pointer moves nothing in the title', async () => {
          const page = await open(viewport, scheme)
          if (coarse) return
          const read = (): Promise<{ title: number; trail: number; age: number }> =>
            page.raw.evaluate((solo) => {
              const width = (slot: string): number =>
                document.querySelector(`${solo} [data-slot="${slot}"]`)!.getBoundingClientRect()
                  .width
              return {
                title: width('kanban-title'),
                trail: width('kanban-trail'),
                age: width('kanban-age'),
              }
            }, SOLO)
          const rest = await read()
          expect(rest.trail, 'the trailing slot is the age alone').toBeCloseTo(rest.age, 0)
          await page.raw.hover(`${SOLO} [data-slot="kanban-card"]`)
          const hovered = await read()
          expect(hovered.title, 'the title keeps its width on hover').toBe(rest.title)
          expect(hovered.trail, 'the slot keeps its width on hover').toBe(rest.trail)
        })

        test('at rest a click on the title end lands on the card link, not a hidden action', async () => {
          const page = await open(viewport, scheme)
          if (coarse) return
          const hit = await page.raw.evaluate((solo) => {
            const actions = document.querySelector(`${solo} [data-slot="kanban-actions"]`)!
            const box = actions.getBoundingClientRect()
            const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
            return { inside: at !== null && actions.contains(at) }
          }, SOLO)
          expect(hit.inside, 'a resting action takes no hit').toBe(false)
        })

        test('the actions never cover the title, on hover or focus', async () => {
          const page = await open(viewport, scheme)
          if (!coarse) await page.raw.hover(`${SOLO} [data-slot="kanban-card"]`)
          else await page.raw.focus(`${SOLO} [data-slot="kanban-menu"]`)
          const reading = await page.raw.evaluate((solo) => {
            const title = document.querySelector(`${solo} [data-slot="kanban-title"]`)!
            // The text nodes only: the empty room the title keeps for the actions is no text.
            const range = document.createRange()
            const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
            let text = 0
            for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
              range.selectNodeContents(node)
              for (const r of range.getClientRects()) text = Math.max(text, r.right)
            }
            const buttons = [
              ...document.querySelectorAll(`${solo} [data-slot="kanban-actions"] button`),
            ]
            const start = Math.min(...buttons.map((b) => b.getBoundingClientRect().left))
            return { text, start }
          }, SOLO)
          expect(reading.text, 'the title text ends before the first action').toBeLessThanOrEqual(
            reading.start,
          )
        })

        test('a card is two tab stops, and the stretched link paints its focus ring inside the card', async () => {
          const page = await open(viewport, scheme)
          const target = `${SOLO} [data-slot="kanban-target"]`
          const menu = `${SOLO} [data-slot="kanban-menu"]`
          await page.raw.keyboard.press('Tab') // keyboard modality, so :focus-visible matches
          await page.raw.focus(target)
          await page.settle()
          expect(await page.computed(target, 'outline-style')).toBe('solid')
          const ring = await page.box('target', target)
          const card = await page.box('card', `${SOLO} [data-slot="card"]`)
          expect(ring.box.left).toBeGreaterThanOrEqual(card.box.left)
          expect(ring.box.right).toBeLessThanOrEqual(card.box.right + 0.5)
          await page.raw.keyboard.press('Tab')
          expect(await page.raw.evaluate((sel) => document.activeElement?.matches(sel), menu)).toBe(
            true,
          )
          expect(await opacityOf(page, `${SOLO} [data-slot="kanban-menu"]`)).toBe(1)
          await page.raw.keyboard.press('Tab')
          const stray = await page.raw.evaluate(
            (solo) => document.activeElement?.closest(solo) !== null,
            SOLO,
          )
          expect(stray, 'a third tab stop inside the card').toBe(false)
        })

        test('Enter on the menu opens Move up, Move down and the other column; Escape returns focus', async () => {
          const page = await open(viewport, scheme)
          const menu = `${SOLO} [data-slot="kanban-menu"]`
          await page.raw.focus(menu)
          await page.raw.keyboard.press('Enter')
          await page.raw.waitForSelector('[role="menu"]')
          const items = await page.raw.$$eval('[role="menuitem"]', (els) =>
            els.map((el) => el.textContent),
          )
          expect(items).toEqual(['Move up', 'Move down', 'Move to Doing'])
          // Base UI moves focus into the menu a frame after it mounts; under load that frame lags. On a
          // phone the menu is an action sheet and focus rests on the menu itself, one arrow from the rows.
          await page.raw.waitForFunction(() =>
            ['menuitem', 'menu'].includes(document.activeElement?.getAttribute('role') ?? ''),
          )
          await page.raw.keyboard.press('Escape')
          await page.raw.waitForSelector('[role="menu"]', { state: 'detached' })
          expect(await page.raw.evaluate((sel) => document.activeElement?.matches(sel), menu)).toBe(
            true,
          )
        })

        test('the board shows three columns wide and one on the phone; Done is virtualised', async () => {
          const page = await open(viewport, scheme)
          const shown = await page.raw.$$eval(
            '[data-testid="kb-board"] section',
            (els) => els.filter((el) => getComputedStyle(el).display !== 'none').length,
          )
          expect(shown).toBe(coarse ? 1 : 3)
          if (coarse) return
          const rendered = await page.count(
            '[data-testid="kb-board"] section[aria-label="Done"] [data-card-id]',
          )
          expect(rendered).toBeGreaterThan(0)
          expect(rendered).toBeLessThan(40)
        })

        test('a card created in a virtualised column is scrolled into its list', async () => {
          const page = await open(viewport, scheme)
          await page.raw.locator('[data-testid="kb-create"] [data-board-add]').click()
          // The open field holds focus.
          await page.raw.keyboard.type('Created card')
          await page.raw.keyboard.press('Enter')
          await page.raw.waitForFunction(() => {
            const card = document.querySelector('[data-card-id="Created card"]')
            const list = card?.closest('[data-slot="virtual-list"]')
            if (!card || !list) return false
            const box = card.getBoundingClientRect()
            const frame = list.getBoundingClientRect()
            return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1
          })
        })

        test('the matrix is two by two under its axes wide and one cell on the phone', async () => {
          const page = await open(viewport, scheme)
          const matrix = await page.raw.$eval('[data-testid="kb-matrix"]', (root) => {
            const shown = (selector: string): DOMRect[] =>
              [...root.querySelectorAll(selector)]
                .filter((el) => getComputedStyle(el).display !== 'none')
                .map((el) => el.getBoundingClientRect())
            const scroller = root.querySelector('[data-column="now"] [data-slot="scroll-area"]')!
            return {
              cells: shown('[data-slot="board-column"]'),
              axes: shown('[data-slot="board-axis"]'),
              scroller: { height: scroller.clientHeight, content: scroller.scrollHeight },
              rem: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
            }
          })
          if (coarse) {
            expect(matrix.cells).toHaveLength(1)
            expect(matrix.axes).toHaveLength(0)
            return
          }
          expect(matrix.axes).toHaveLength(4)
          const [first, second, third, fourth] = matrix.cells as [
            DOMRect,
            DOMRect,
            DOMRect,
            DOMRect,
          ]
          expect(second.top).toBe(first.top)
          expect(fourth.top).toBe(third.top)
          expect(third.top).toBeGreaterThan(first.bottom)
          expect(third.left).toBe(first.left)
          expect(fourth.left).toBe(second.left)
          expect(Math.abs(second.width - first.width)).toBeLessThanOrEqual(1)
          expect(matrix.scroller.height).toBeLessThanOrEqual(28 * matrix.rem)
          expect(matrix.scroller.content).toBeGreaterThan(matrix.scroller.height)

          const item = (id: string): string =>
            `[data-testid="kb-matrix"] [data-slot="board-item"]:has([data-card-id="${id}"])`
          await page.raw.dragAndDrop(
            item('plan-1'),
            '[data-testid="kb-matrix"] [data-column="drop"]',
          )
          await page.settle()
          expect(
            await page.count(
              '[data-testid="kb-matrix"] [data-column="drop"] [data-card-id="plan-1"]',
            ),
          ).toBe(1)
        })

        test('a native drag moves a card between columns, says so, and gives the card focus', async () => {
          if (coarse) return // the phone shows one column; its move path is the menu
          const page = await open(viewport, scheme)
          const item = (id: string): string =>
            `[data-testid="kb-board"] [data-slot="board-item"]:has([data-card-id="${id}"])`
          const target = await page.box('target', item('doing-4'))
          await page.raw.dragAndDrop(item('todo-1'), item('doing-4'), {
            targetPosition: { x: target.box.width / 2, y: target.box.height - 6 },
          })
          await page.settle()
          const doing = await page.raw.$$eval(
            '[data-testid="kb-board"] [data-column="doing"] [data-card-id]',
            (els) => els.map((el) => el.getAttribute('data-card-id')),
          )
          expect(doing).toEqual(['doing-1', 'doing-2', 'doing-3', 'doing-4', 'todo-1'])
          expect(
            await page.raw.textContent('[data-testid="kb-board"] [data-slot="board"] output'),
          ).toBe('Fix the cache key (todo 1) moved to Doing, position 5 of 5')
          const focused = await page.raw.evaluate(() =>
            document.activeElement?.closest('[data-card-id]')?.getAttribute('data-card-id'),
          )
          expect(focused).toBe('todo-1')
        })

        test('on the phone a menu move to a hidden column shows it and keeps the card in focus', async () => {
          if (!coarse) return
          const page = await open(viewport, scheme)
          const menu = '[data-testid="kb-board"] [data-card-id="todo-1"] [data-slot="kanban-menu"]'
          await page.raw.click(menu)
          await page.raw.waitForSelector('[role="menu"]')
          await page.raw.click('[role="menuitem"]:has-text("Move to Doing")')
          await page.raw.waitForFunction(
            () =>
              document.activeElement?.closest('[data-card-id]')?.getAttribute('data-card-id') ===
              'todo-1',
          )
          const shown = await page.raw.$$eval('[data-testid="kb-board"] section', (els) =>
            els
              .filter((el) => getComputedStyle(el).display !== 'none')
              .map((el) => el.dataset['column']),
          )
          expect(shown).toEqual(['doing'])
        })

        test('a long title wraps and clips after three lines', async () => {
          const page = await open(viewport, scheme)
          const lines = await page.raw.evaluate((sel) => {
            const el = document.querySelector<HTMLElement>(sel)!
            const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight)
            return Math.round(el.getBoundingClientRect().height / lineHeight)
          }, `${SOLO} [data-slot="kanban-title"]`)
          expect(lines, 'the title takes three lines, not two and not four').toBe(3)
        })

        test("a three-line card fits the row of a table's windowed board", async () => {
          const page = await open(viewport, scheme)
          const fit = await page.raw.$eval('[data-testid="kb-tall"]', (el) => ({
            card: el.firstElementChild!.getBoundingClientRect().height,
            row: Number((el as HTMLElement).dataset['rowPx']),
          }))
          expect(fit.card).toBeLessThanOrEqual(fit.row)
        })

        test('six columns fit the board of a 1440 window with the rail open', async () => {
          if (coarse) return
          const page = await open(viewport, scheme)
          const widths = await page.raw.$$eval(
            '[data-testid="kb-six"] section[data-column]',
            (els) => els.map((el) => el.getBoundingClientRect()),
          )
          expect(widths).toHaveLength(6)
          const box = await page.raw.$eval('[data-testid="kb-six"]', (el) =>
            el.getBoundingClientRect(),
          )
          expect(widths[5]!.right).toBeLessThanOrEqual(box.right + 0.5)
          expect(widths[0]!.width).toBeGreaterThanOrEqual(176)
        })

        test('the page does not scroll sideways', async () => {
          const page = await open(viewport, scheme)
          expectNoHorizontalOverflow(await page.horizontalOverflow(), 'cards-kanban', viewport)
        })

        test('axe finds nothing serious or critical', async () => {
          const page = await open(viewport, scheme)
          await page.raw.addScriptTag({ content: axeSource })
          const violations = await page.raw.evaluate(async () => {
            const axe = (
              window as unknown as {
                axe: {
                  run: () => Promise<{
                    violations: { id: string; impact: string; nodes: { html: string }[] }[]
                  }>
                }
              }
            ).axe
            const result = await axe.run()
            return result.violations
              .filter((v) => v.impact === 'serious' || v.impact === 'critical')
              .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`)
          })
          expect(violations).toEqual([])
        })
      })
    }
  }
})
