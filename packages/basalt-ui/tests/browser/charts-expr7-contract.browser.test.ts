/**
 * Expression cycle 7's contract fields (`v3-expr-7-contract` (b) and (c)) in real Chrome at 1800 and
 * 390. (b): an entity column's main text and a footer fact value set with `mono` draw in the mono
 * face with tabular numerals inside their card, the same text without it stays sans, and the flag
 * moves no card. (c): a stacked `BarList` of twelve long names keeps every name whole at both widths,
 * draws each row's parts inside its track in the series' colors, and shows its legend.
 *
 * The page is the gallery story `charts-expr7-contract` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE, PHONE]
const WHEN = '21 Oct 03:12'
const SLOTS = ['figure', 'card', 'table'] as const

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-expr7-contract', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="stacked"] [data-slot="bar-list-segment"]')
  await page.settle()
  return page
}

type Face = {
  family: string
  numeric: string
  /** How far the text's box reaches past its card's right edge (px, <= 0 inside). */
  overhang: number
}

/** The face of every visible footer value that reads the time, and every entity name, of a test id. */
const facesOf = (page: LayoutPage, id: string): Promise<Face[]> =>
  page.raw.evaluate(
    ({ id, when }) => {
      const root = document.querySelector(`[data-testid="${id}"]`)!
      const edge = root.getBoundingClientRect().right
      const leaves = [...root.querySelectorAll<HTMLElement>('dd, [data-slot="table-entity-name"]')]
        .filter((el) => el.tagName !== 'DD' || el.textContent === when)
        .filter((el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0)
      return leaves.map((el) => {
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
  page.raw.evaluate(
    (sel) => document.querySelector(sel)!.getBoundingClientRect().height,
    `[data-testid="${id}"]`,
  )

type StackedRow = {
  label: string
  /** The label's full text width minus its box: > 0 means the name is cut. */
  cut: number
  segments: number
  /** The parts' summed width minus the track's width: > 0.5 means a part overflows. */
  spill: number
  colors: string[]
}

const stackedRows = (page: LayoutPage): Promise<StackedRow[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-testid="stacked"] [data-slot="bar-list-row"]')].map(
      (row) => {
        const label = row.querySelector<HTMLElement>('[data-slot="bar-list-label"]')!
        const track = row.querySelector<HTMLElement>('[data-slot="bar-list-track"]')!
        const parts = [...row.querySelectorAll<HTMLElement>('[data-slot="bar-list-segment"]')]
        const left = track.getBoundingClientRect().left
        const right = Math.max(left, ...parts.map((p) => p.getBoundingClientRect().right))
        return {
          label: label.textContent ?? '',
          cut: label.scrollWidth - label.clientWidth,
          segments: parts.length,
          spill: right - track.getBoundingClientRect().right,
          colors: parts.map((p) => getComputedStyle(p).backgroundColor),
        }
      },
    ),
  )

describe('mono entity names and footer values, expression cycle 7', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name}`, () => {
      test('a flagged slot draws in the mono face with tabular numerals, inside its card', async () => {
        const page = await open(viewport)
        for (const slot of SLOTS) {
          const faces = await facesOf(page, `${slot}-mono`)
          expect(faces.length, slot).toBeGreaterThan(0)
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
          expect(faces.length, slot).toBeGreaterThan(0)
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
      })
    })
  }
})

describe('a stacked BarList keeps every name, expression cycle 7', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name}`, () => {
      test('all twelve long names are drawn whole', async () => {
        const page = await open(viewport)
        const rows = await stackedRows(page)
        expect(rows).toHaveLength(12)
        for (const row of rows) expect(row.cut, row.label).toBeLessThanOrEqual(0)
      })

      test("each row's parts stack inside its track in four series colors; the zero row draws none", async () => {
        const page = await open(viewport)
        const rows = await stackedRows(page)
        for (const row of rows.slice(0, 11)) {
          expect(row.segments, row.label).toBe(4)
          expect(row.spill, row.label).toBeLessThanOrEqual(0.5)
          expect(new Set(row.colors).size, row.label).toBe(4)
        }
        expect(rows[11]!.segments).toBe(0)
      })

      test('the legend names the four series and the page does not scroll sideways', async () => {
        const page = await open(viewport)
        const legend = await page.raw.evaluate(() =>
          [
            ...document.querySelectorAll(
              '[data-testid="stacked"] [data-slot="data-panel-legend"] li',
            ),
          ].map((li) => li.textContent),
        )
        expect(legend).toEqual(['Production', 'Evals', 'Development', 'Other'])
        const overflow = await page.raw.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow).toBeLessThanOrEqual(0)
      })
    })
  }
})
