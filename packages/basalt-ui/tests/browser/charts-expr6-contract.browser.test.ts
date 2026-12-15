/**
 * The mono slots of expression cycle 6 (`v3-expr-6-contract` (b)) in real Chrome at 1800 and 390: a
 * figure `period`, a `StatCell` and `StatCard` `sub` and an entity column's secondary text set with
 * their mono flag draw in the mono face with tabular numerals, the same slot without it stays in the
 * sans face, and the flag moves no card or row: each mono card is as tall as its sans twin and its
 * text stays inside the card.
 *
 * The page is the gallery story `charts-expr6-contract` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE, PHONE]
const WHEN = '2026-11-16 03:12 UTC'
const SLOTS = ['figure', 'cell', 'card', 'table'] as const

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-expr6-contract', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="table-sans"] [data-slot="table-entity-sub"]')
  await page.settle()
  return page
}

type Face = {
  family: string
  numeric: string
  /** How far the text's box reaches past its card's right edge (px, <= 0 inside). */
  overhang: number
}

/**
 * The face of every rendered, visible element of a test id that holds one time or id: the leaf
 * whose own text is the timestamp, or an entity's secondary text.
 */
const facesOf = (page: LayoutPage, id: string): Promise<Face[]> =>
  page.raw.evaluate(
    ({ id, when }) => {
      const root = document.querySelector(`[data-testid="${id}"]`)!
      const edge = root.getBoundingClientRect().right
      const leaves = [...root.querySelectorAll<HTMLElement>('*')].filter(
        (el) =>
          el.dataset['slot'] === 'table-entity-sub' ||
          (el.children.length === 0 && el.textContent === when),
      )
      return leaves
        .filter((el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0)
        .map((el) => {
          const style = getComputedStyle(el)
          return {
            family: style.fontFamily,
            numeric: style.fontVariantNumeric,
            overhang: el.getBoundingClientRect().right - edge,
          }
        })
    },
    { id, when: WHEN },
  )

const heightOf = (page: LayoutPage, id: string): Promise<number> =>
  page.raw.evaluate((sel) => {
    const r = document.querySelector(sel)!.getBoundingClientRect()
    return r.height
  }, `[data-testid="${id}"]`)

describe('mono slots for times and ids, expression cycle 6', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name}`, () => {
      test('a flagged slot draws in the mono face with tabular numerals, inside its card', async () => {
        const page = await open(viewport)
        for (const slot of SLOTS) {
          const faces = await facesOf(page, `${slot}-mono`)
          // The StatCard sub line hides below `narrow`; every other slot shows at both widths.
          if (slot !== 'card') expect(faces.length, slot).toBeGreaterThan(0)
          for (const face of faces) {
            expect(face.family, slot).toContain('JetBrains Mono')
            expect(face.numeric, slot).toContain('tabular-nums')
            expect(face.overhang, slot).toBeLessThanOrEqual(0.5)
          }
        }
      })

      test('the same slot without the flag stays in the sans face', async () => {
        const page = await open(viewport)
        for (const slot of SLOTS) {
          const faces = await facesOf(page, `${slot}-sans`)
          if (slot !== 'card') expect(faces.length, slot).toBeGreaterThan(0)
          for (const face of faces) expect(face.family, slot).not.toContain('JetBrains Mono')
        }
      })

      test('the flag moves no card or row: each mono card is as tall as its sans twin', async () => {
        const page = await open(viewport)
        for (const slot of SLOTS) {
          const mono = await heightOf(page, `${slot}-mono`)
          const sans = await heightOf(page, `${slot}-sans`)
          expect(mono, slot).toBeCloseTo(sans, 0)
        }
        const overflow = await page.raw.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow).toBeLessThanOrEqual(0)
      })
    })
  }
})
