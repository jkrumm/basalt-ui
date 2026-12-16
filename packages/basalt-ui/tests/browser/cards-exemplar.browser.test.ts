/**
 * S8 (docs/v3/concepts/charts-cards-kanban.md section 9): the `StatCard` exemplar at 1800x1200 and
 * 390x844, in both schemes. Geometry the owner's eye cannot hold across five states is asserted
 * here: one height across every phase, one left edge from tile to figure to footer label, controls
 * that wrap below `@regular`, a chart slot that cannot move the card, a focus ring that paints, and
 * a phone with no sideways scroll.
 *
 * The page is the gallery story `cards-exemplar` (`gallery.tsx`); `?scheme=` picks the color scheme.
 */
import { describe, expect, test } from 'vitest'
import { expectNoHorizontalOverflow, openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [DESKTOP, PHONE]
const PHASES = ['ready', 'loading', 'stale', 'empty', 'error'] as const
const ANATOMIES = ['plain', 'sub', 'chart', 'both'] as const

/** The row the ready inset ends on, per anatomy. */
const LAST_ROW: Record<(typeof ANATOMIES)[number], string> = {
  plain: '[data-slot="stat-figure"]',
  // A one-line sub is part of the figure row.
  sub: '[data-slot="stat-figure"]',
  chart: '[data-slot="stat-chart"]',
  both: '[data-slot="stat-chart"]',
}

async function open(viewport: Viewport, scheme: 'light' | 'dark'): Promise<LayoutPage> {
  const page = await openStory(
    'cards-exemplar',
    viewport,
    'reduce',
    viewport === PHONE ? 'coarse' : 'fine',
    `?scheme=${scheme}`,
  )
  await page.settle()
  return page
}

const within = (id: string, selector: string): string => `[data-testid="${id}"] ${selector}`
const EDGE_TOLERANCE = 0.5
const titleOf = (id: string): string => within(id, '[data-slot="card-band"] p')
const controlsOf = (id: string): string => within(id, '[data-slot="stat-controls"]')

describe('StatCard exemplar', () => {
  test('fills a fixed-width flex parent', async () => {
    const page = await open(DESKTOP, 'light')
    const widths = await page.raw.evaluate(() => {
      const card = document.querySelector('[data-testid="cx-bare"] [data-slot="stat-card"]')!
      const parent = document.createElement('li')
      parent.style.display = 'flex'
      parent.style.width = '160px'
      parent.style.flexShrink = '0'
      card.parentElement!.append(parent)
      parent.append(card)
      return {
        parent: parent.getBoundingClientRect().width,
        root: card.getBoundingClientRect().width,
        card: card.querySelector('[data-slot="card"]')!.getBoundingClientRect().width,
      }
    })
    expect(widths.parent).toBe(160)
    expect(widths.root).toBeCloseTo(160, 1)
    expect(widths.card).toBeCloseTo(160, 1)
  })

  for (const scheme of ['light', 'dark'] as const) {
    for (const viewport of VIEWPORTS) {
      describe(`${viewport.name}, ${scheme}`, () => {
        test('card height is equal across all five phases', async () => {
          const page = await open(viewport, scheme)
          const heights: [string, number][] = []
          for (const phase of PHASES) {
            const { box } = await page.box(phase, within(`cx-${phase}`, '[data-slot="card"]'))
            heights.push([phase, box.height])
          }
          const first = heights[0]![1]
          for (const [phase, height] of heights) {
            expect(
              Math.abs(height - first),
              `${phase} is ${height}px, ready is ${first}px`,
            ).toBeLessThanOrEqual(0.5)
          }
        })

        test('each anatomy holds one height across all five phases', async () => {
          const page = await open(viewport, scheme)
          for (const anatomy of ANATOMIES) {
            const ready = await page.box(
              'ready',
              within(`cx-${anatomy}-ready`, '[data-slot="card"]'),
            )
            for (const phase of PHASES) {
              const { box } = await page.box(
                phase,
                within(`cx-${anatomy}-${phase}`, '[data-slot="card"]'),
              )
              expect(
                Math.abs(box.height - ready.box.height),
                `${anatomy} ${phase} is ${box.height}px, ready is ${ready.box.height}px`,
              ).toBeLessThanOrEqual(0.5)
            }
          }
        })

        test('the inset ends at its last row: no empty band under the figure', async () => {
          const page = await open(viewport, scheme)
          for (const anatomy of ANATOMIES) {
            const id = `cx-${anatomy}-ready`
            const inset = await page.box('inset', within(id, '[data-slot="inset"]'))
            const padding = Number.parseFloat(
              await page.computed(within(id, '[data-slot="inset"]'), 'padding-bottom'),
            )
            const last = await page.box('last row', within(id, LAST_ROW[anatomy]))
            expect(
              Math.abs(inset.box.bottom - padding - last.box.bottom),
              `${anatomy}: inset content ends at ${inset.box.bottom - padding}, last row at ${last.box.bottom}`,
            ).toBeLessThanOrEqual(0.5)
          }
        })

        test('the stale marker sits in the figure row, and nothing in the inset is absolute', async () => {
          const page = await open(viewport, scheme)
          for (const anatomy of ANATOMIES) {
            const id = `cx-${anatomy}-stale`
            expect(
              await page.count(within(id, '[data-slot="stat-figure"] [data-slot="stat-stale"]')),
            ).toBe(1)
            const absolute = await page.raw.evaluate(
              (sel) =>
                [...document.querySelectorAll(`${sel} *`)].filter((el) => {
                  // A 1 px clipped `sr-only` label is not layout; anything visible is.
                  const { width, height } = el.getBoundingClientRect()
                  return getComputedStyle(el).position === 'absolute' && width > 1 && height > 1
                }).length,
              within(id, '[data-slot="inset"]'),
            )
            expect(absolute, `${anatomy}: absolutely positioned elements in the inset`).toBe(0)
            const figure = await page.box('figure row', within(id, '[data-slot="stat-figure"]'))
            const marker = await page.box('stale', within(id, '[data-slot="stat-stale"]'))
            expect(marker.box.top).toBeGreaterThanOrEqual(figure.box.top - 0.5)
            expect(marker.box.bottom).toBeLessThanOrEqual(figure.box.bottom + 0.5)
            expect(marker.box.right).toBeLessThanOrEqual(figure.box.right + 0.5)
          }
        })

        test('every phase prints its own data-phase and the slot runs only in ready and stale', async () => {
          const page = await open(viewport, scheme)
          for (const phase of PHASES) {
            const printed = await page.raw.getAttribute(
              within(`cx-${phase}`, '[data-slot="card-phase"]'),
              'data-phase',
            )
            expect(printed).toBe(phase)
            const drawn = await page.count(within(`cx-${phase}`, '[data-slot="stat-chart"]'))
            expect(drawn, `${phase} chart box`).toBe(phase === 'ready' || phase === 'stale' ? 1 : 0)
          }
        })

        test('tile, figure and footer label share one left edge', async () => {
          const page = await open(viewport, scheme)
          const tile = await page.box('tile', within('cx-ready', '[data-slot="icon-tile"]'))
          const figure = await page.box('figure', within('cx-ready', '[data-slot="stat-figure"]'))
          const label = await page.box(
            'footer label',
            within('cx-ready', '[data-slot="stat-footer"] dt'),
          )
          const chart = await page.box('chart', within('cx-ready', '[data-slot="stat-chart"]'))
          const card = await page.box('card', within('cx-ready', '[data-slot="card"]'))
          const edge = tile.box.left
          for (const part of [figure, label, chart]) {
            expect(
              Math.abs(part.box.left - edge),
              `${part.name} at ${part.box.left}, tile at ${edge}`,
            ).toBeLessThanOrEqual(EDGE_TOLERANCE)
          }
          // The left edge is a real gutter, not the card's own border.
          expect(edge - card.box.left).toBeGreaterThanOrEqual(12 - EDGE_TOLERANCE)
        })

        test('a one-line sub sits beside the figure, or in the delta line of a narrower card', async () => {
          const page = await open(viewport, scheme)
          // `cx-ready` is narrower than `@regular` at both viewports; `cx-wide` is wider on the desktop.
          for (const id of ['cx-ready', 'cx-wide']) {
            const read = await page.raw.evaluate((root) => {
              const box = (selector: string): DOMRect =>
                document.querySelector(`${root} ${selector}`)!.getBoundingClientRect()
              /** The text baseline: an empty inline box sits on it. */
              const baseline = (selector: string): number => {
                const probe = document.createElement('span')
                probe.style.cssText = 'display:inline-block;width:0;height:0'
                const el = document.querySelector(`${root} ${selector}`)!
                el.prepend(probe)
                const y = probe.getBoundingClientRect().bottom
                probe.remove()
                return y
              }
              return {
                width: box('[data-slot="stat-card"]').width,
                figure: box('[data-basalt-figure]').toJSON() as DOMRect,
                pill: box('[data-slot="delta-badge"]').toJSON() as DOMRect,
                sub: box('[data-slot="stat-sub"]').toJSON() as DOMRect,
                figureBaseline: baseline('[data-basalt-figure]'),
                subBaseline: baseline('[data-slot="stat-sub"]'),
                pillBaseline: baseline('[data-slot="delta-badge"] > :last-child'),
              }
            }, `[data-testid="${id}"]`)
            const { width, figure, pill, sub } = read
            if (width >= 480) {
              expect(Math.abs(read.subBaseline - read.figureBaseline)).toBeLessThanOrEqual(1)
              expect(Math.abs(read.pillBaseline - read.figureBaseline)).toBeLessThanOrEqual(1)
              expect(sub.left).toBeGreaterThan(figure.right)
            } else if (width >= 240) {
              expect(sub.top).toBeGreaterThanOrEqual(figure.bottom - 0.5)
              expect(Math.abs(read.subBaseline - read.pillBaseline)).toBeLessThanOrEqual(1)
              expect(Math.abs(sub.left - pill.right - 8)).toBeLessThanOrEqual(1)
            }
          }
        })

        test('the chart slot gets the 72 px box and cannot grow the card', async () => {
          const page = await open(viewport, scheme)
          const box = await page.box('chart box', within('cx-ready', '[data-slot="stat-chart"]'))
          expect(box.box.height).toBeCloseTo(72, 0)
          expect(
            await page.raw.getAttribute(
              within('cx-ready', '[data-testid="cx-chart-fill"]'),
              'data-box-height',
            ),
          ).toBe('72')
          expect(
            await page.raw.getAttribute(
              within('cx-stale', '[data-testid="cx-chart-fill"]'),
              'data-box-phase',
            ),
          ).toBe('stale')
          const normal = await page.box('narrow card', within('cx-narrow', '[data-slot="card"]'))
          const greedy = await page.box('greedy card', within('cx-greedy', '[data-slot="card"]'))
          expect(Math.abs(greedy.box.height - normal.box.height)).toBeLessThanOrEqual(0.5)
        })

        test('a card with no icon, no chart and no sub keeps the left edge and a dash', async () => {
          const page = await open(viewport, scheme)
          const figure = await page.box('figure', within('cx-bare', '[data-slot="stat-figure"]'))
          const label = await page.box(
            'footer label',
            within('cx-bare', '[data-slot="stat-footer"] dt'),
          )
          expect(Math.abs(figure.box.left - label.box.left)).toBeLessThanOrEqual(EDGE_TOLERANCE)
          expect(
            await page.raw.textContent(within('cx-bare', '[data-slot="stat-figure"]')),
          ).toContain('–')
        })

        test('a click on the figure, the sub line and the blank inset reaches the link, with a pointer', async () => {
          const page = await open(viewport, scheme)
          const card = 'cx-link'
          await page.raw.locator('[data-testid="cx-link"]').scrollIntoViewIfNeeded()
          const spots = {
            figure: within('cx-link', '[data-slot="stat-figure"] > span'),
            sub: within('cx-link', '[data-slot="stat-sub"]'),
            inset: within('cx-link', '[data-slot="inset"]'),
          }
          // The sub line is hidden below @narrow, so the phone reads the other two.
          for (const [name, selector] of Object.entries(spots)) {
            if (
              name === 'sub' &&
              viewport === PHONE &&
              (await page.raw.locator(selector).isHidden())
            )
              continue
            const hit = await page.raw.evaluate(
              ({ selector, root }) => {
                const el = document.querySelector<HTMLElement>(selector)
                if (el === null) throw new Error(`LAYOUT: no ${selector}`)
                const r = el.getBoundingClientRect()
                // The blank inset is read at its bottom-right corner, clear of every row.
                const blank = selector.endsWith('"inset"]')
                const x = blank ? r.right - 6 : r.left + r.width / 2
                const y = blank ? r.bottom - 6 : r.top + r.height / 2
                const top = document.elementFromPoint(x, y)
                return {
                  slot: top?.getAttribute('data-slot') ?? top?.tagName ?? null,
                  cursor: top === null ? '' : getComputedStyle(top).cursor,
                  inside: top?.closest(root) !== null,
                  x,
                  y,
                }
              },
              { selector, root: `[data-testid="cx-link"]` },
            )
            expect(hit.slot, `${name} hits the target`).toBe('stat-target')
            expect(hit.cursor, `${name} cursor`).toBe('pointer')
            expect(hit.inside).toBe(true)
          }
          const figure = await page.box('figure', spots.figure)
          await page.raw.mouse.click(
            figure.box.left + figure.box.width / 2,
            figure.box.top + figure.box.height / 2,
          )
          expect(await page.raw.evaluate(() => location.hash), `${card} activates`).toBe('#shipped')
        })

        test('the info glyph and the menu keep their own click on a linked card', async () => {
          const page = await open(viewport, scheme)
          const root = '[data-testid="cx-link-menu"]'
          await page.raw.locator(root).scrollIntoViewIfNeeded()
          const opens = async (button: string): Promise<boolean> => {
            await page.raw.click(button)
            return page.raw.evaluate((sel) => {
              const id = document.querySelector(sel)?.getAttribute('popovertarget')
              return id === null || id === undefined
                ? false
                : (document.getElementById(id)?.matches(':popover-open') ?? false)
            }, button)
          }
          expect(await opens(`${root} [data-slot="stat-menu"]`), 'the menu opens').toBe(true)
          await page.raw.keyboard.press('Escape')
          expect(await opens(`${root} [data-slot="info-hint"]`), 'the info glyph opens').toBe(true)
          expect(await page.raw.evaluate(() => location.hash), 'the link did not fire').toBe('')
        })

        test('the retry button of a linked card in the error phase takes its own click', async () => {
          const page = await open(viewport, scheme)
          const retry = within('cx-link-error', '[data-slot="card-phase"] button')
          await page.raw.locator(retry).scrollIntoViewIfNeeded()
          const hit = await page.raw.evaluate((sel) => {
            const el = document.querySelector<HTMLElement>(sel)
            if (el === null) throw new Error('LAYOUT: no retry button')
            const r = el.getBoundingClientRect()
            return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el
          }, retry)
          expect(hit, 'the retry button is the topmost element at its centre').toBe(true)
        })

        test('the stretched link paints its focus ring inside the card', async () => {
          const page = await open(viewport, scheme)
          const target = within('cx-link', '[data-slot="stat-target"]')
          await page.raw.focus(target)
          await page.raw.keyboard.press('Shift+Tab')
          await page.raw.keyboard.press('Tab')
          expect(await page.computed(target, 'outline-style')).toBe('solid')
          const ring = await page.box('target', target)
          const card = await page.box('card', within('cx-link', '[data-slot="card"]'))
          expect(ring.box.left).toBeGreaterThanOrEqual(card.box.left)
          expect(ring.box.right).toBeLessThanOrEqual(card.box.right + 0.5)
          // The offset is negative, so the outline lies inside the clipped card.
          expect(Number.parseFloat(await page.computed(target, 'outline-offset'))).toBeLessThan(0)
        })
      })
    }
  }

  describe('controls wrap below @regular', () => {
    test('at 360 px the controls take a second header row; at 560 px they share the title row', async () => {
      const page = await open(DESKTOP, 'light')
      const narrowTitle = await page.box('narrow title', titleOf('cx-narrow'))
      const narrowControls = await page.box('narrow controls', controlsOf('cx-narrow'))
      expect(narrowControls.box.top).toBeGreaterThanOrEqual(narrowTitle.box.bottom)
      const wideTitle = await page.box('wide title', titleOf('cx-wide'))
      const wideControls = await page.box('wide controls', controlsOf('cx-wide'))
      expect(wideControls.box.top).toBeLessThan(wideTitle.box.bottom)
      expect(wideControls.box.left).toBeGreaterThan(wideTitle.box.left)
    })

    test('on the phone the controls sit on a second row', async () => {
      const page = await open(PHONE, 'light')
      const title = await page.box('title', within('cx-ready', '[data-slot="card-band"] p'))
      const controls = await page.box('controls', within('cx-ready', '[data-slot="stat-controls"]'))
      expect(controls.box.top).toBeGreaterThanOrEqual(title.box.bottom)
    })
  })

  describe('phone', () => {
    for (const scheme of ['light', 'dark'] as const) {
      test(`no horizontal overflow at 390, ${scheme}`, async () => {
        const page = await open(PHONE, scheme)
        expectNoHorizontalOverflow(
          await page.horizontalOverflow(),
          'a stat card must fit a 390 px phone with no sideways scroll',
          PHONE,
        )
      })
    }
  })
})
