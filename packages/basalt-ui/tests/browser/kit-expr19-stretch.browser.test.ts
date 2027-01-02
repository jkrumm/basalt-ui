/**
 * Expression cycle 19 (`v3-expr-19-kit-fixes` 1; n98 .38, probe n88, n90, n92, n70, n76): a card a grid row stretches
 * leaves no blank band under what it PAINTS. Cycle 18's test read the inset's box, which grows by itself and so
 * passed while the pages kept the band; this one reads the lowest text or bar the card draws. A table fills its box,
 * so the band under its last row stays within a share of one row of the natural card's. A ranked list is the
 * exception: its rows keep their pitch at the top and the free space is under the last one. Fixture: `../layout/fixture/kit-expr19-stretch-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 2400 }

const STORY = 'kit-expr19-stretch'

async function open(): Promise<LayoutPage> {
  const page = await openStory(STORY, WIDE, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="k19-list"] [data-slot="bar-list-row"]')
  await page.settle()
  return page
}

/** The px between a card's bottom edge and the lowest thing it paints: a text, a bar, a rule. */
const band = (page: LayoutPage, id: string): Promise<{ band: number; height: number }> =>
  page.raw.evaluate((testid: string) => {
    const card = document.querySelector(`[data-testid="${testid}"] [data-slot="card"]`)!
    let lowest = card.getBoundingClientRect().top
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) {
        if (!n.textContent?.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        const b = range.getBoundingClientRect()
        if (b.height > 0) lowest = Math.max(lowest, b.bottom)
        continue
      }
      const el = n as Element
      const style = getComputedStyle(el)
      const b = el.getBoundingClientRect()
      if (style.visibility === 'hidden' || b.height === 0 || b.width === 0) continue
      const leaf = el.children.length === 0
      const paints =
        leaf &&
        (style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderBottomWidth) > 0)
      if (paints) lowest = Math.max(lowest, b.bottom)
    }
    const box = card.getBoundingClientRect()
    return { band: box.bottom - lowest, height: box.height }
  }, id)

describe('a long entity name in a half-width table', () => {
  test('wraps onto a second line, never ends in an ellipsis', async () => {
    const page = await open()
    const m = await page.raw.evaluate(() => {
      const name = document.querySelector(
        '[data-testid="k19-panel"] [data-slot="table-entity-name"]',
      ) as HTMLElement
      const box = name.getBoundingClientRect()
      return { cut: name.scrollWidth - name.clientWidth, height: box.height }
    })
    expect(m.cut, 'the name is whole').toBeLessThanOrEqual(1)
    expect(m.height, 'it took a second line').toBeGreaterThan(24)
  })
})

describe('a stretched card leaves no blank band under what it paints', () => {
  test("panel: the band under the last row is the natural card's, plus a share of the extra", async () => {
    const page = await open()
    const stretched = await band(page, 'k19-panel')
    const natural = await band(page, 'k19-panel-natural')
    expect(stretched.height, 'the row stretched the card').toBeGreaterThan(natural.height + 60)
    // A band of the extra height would be 60 px and more: the rows took it.
    expect(stretched.band).toBeLessThanOrEqual(natural.band + 40)
  })
})

type Rows = { cardTop: number; cardBottom: number; tops: number[]; lastBottom: number }

/** Each card's rows inside one frame, measured from the card's own top. */
const rows = (page: LayoutPage, id: string): Promise<Rows[]> =>
  page.raw.evaluate((testid: string) => {
    const cards = document.querySelectorAll(`[data-testid="${testid}"] [data-slot="card"]`)
    return [...cards].map((card) => {
      const box = card.getBoundingClientRect()
      const boxes = [...card.querySelectorAll('[data-slot="bar-list-row"]')].map((row) =>
        row.getBoundingClientRect(),
      )
      return {
        cardTop: box.top,
        cardBottom: box.bottom,
        tops: boxes.map((b) => b.top - box.top),
        lastBottom: boxes.at(-1)!.bottom,
      }
    })
  }, id)

const pitches = (card: Rows): number[] =>
  card.tops.slice(1).map((top, i) => Math.round(top - card.tops[i]!))

describe('a ranked list in a stretched card keeps its row pitch', () => {
  test('two lists of 2 and 7 rows in a CardGrid space their rows the same', async () => {
    const page = await open()
    const [short, long] = await rows(page, 'k19-grid')
    expect(short!.cardTop, 'the cards sit side by side').toBe(long!.cardTop)
    expect(short!.cardBottom, 'the grid stretched the short card').toBeCloseTo(long!.cardBottom, 0)
    expect(pitches(short!)).toEqual([40])
    expect(pitches(long!)).toEqual([40, 40, 40, 40, 40, 40])
    expect(short!.tops[0]).toBeCloseTo(long!.tops[0]!, 0)
    expect(
      short!.cardBottom - short!.lastBottom,
      'the free space is under the last row',
    ).toBeGreaterThan(5 * 40)
  })

  test('a list beside a taller neighbour keeps its natural rows', async () => {
    const page = await open()
    const [stretched] = await rows(page, 'k19-list')
    const [natural] = await rows(page, 'k19-list-natural')
    expect(stretched!.cardBottom - stretched!.cardTop).toBeGreaterThan(
      natural!.cardBottom - natural!.cardTop + 60,
    )
    expect(stretched!.tops).toEqual(natural!.tops)
  })
})
