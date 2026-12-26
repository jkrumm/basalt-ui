/**
 * Expression cycle 18 (`v3-expr-18-kit-fixes` 5; n88 .17, n90 .26, n92 .44, probe n70 and n76): a card a grid row
 * stretches leaves no blank band under its content. The lowest thing a card draws (its inset's box, its footer's
 * text) ends where an unstretched copy of it ends, within a pixel of the card's own gutter: the extra height
 * goes into the inset (a table or list body grows) or above a footer that stays at the card's bottom.
 * Fixture: `../layout/fixture/kit-expr18-stretch-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 2400 }

const STORY = 'kit-expr18-stretch'

async function open(): Promise<LayoutPage> {
  const page = await openStory(STORY, WIDE, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="k18-stat"] [data-slot="stat-footer"]')
  await page.settle()
  return page
}

/** The px between a card's bottom edge and the lowest box it paints: an inset, a footer fact. */
const tail = (page: LayoutPage, id: string): Promise<{ tail: number; height: number }> =>
  page.raw.evaluate((testid: string) => {
    const card = document.querySelector(`[data-testid="${testid}"] [data-slot="card"]`)!
    const bottom = card.getBoundingClientRect().bottom
    const painted = [...card.querySelectorAll('[data-slot="inset"], [data-slot="stat-footer"] > *')]
    const lowest = Math.max(...painted.map((el) => el.getBoundingClientRect().bottom))
    return { tail: bottom - lowest, height: card.getBoundingClientRect().height }
  }, id)

describe('a stretched card leaves no blank band under its content', () => {
  test('stat: the footer follows the well, which takes the extra height', async () => {
    const page = await open()
    const gap = (id: string): Promise<number> =>
      page.raw.evaluate((testid: string) => {
        const card = document.querySelector(`[data-testid="${testid}"] [data-slot="card"]`)!
        const well = card.querySelector('[data-slot="inset"]')!.getBoundingClientRect()
        const footer = card.querySelector('[data-slot="stat-footer"]')!.getBoundingClientRect()
        return footer.top - well.bottom
      }, id)
    expect(Math.abs((await gap('k18-stat')) - (await gap('k18-stat-natural')))).toBeLessThanOrEqual(
      1,
    )
  })

  for (const id of ['panel', 'list', 'stat']) {
    test(`${id}: the stretched card ends where its content ends, as the natural one does`, async () => {
      const page = await open()
      const stretched = await tail(page, `k18-${id}`)
      const natural = await tail(page, `k18-${id}-natural`)
      expect(stretched.height, 'the row stretched the card').toBeGreaterThan(natural.height + 100)
      expect(stretched.tail).toBeLessThanOrEqual(natural.tail + 1)
    })
  }
})
