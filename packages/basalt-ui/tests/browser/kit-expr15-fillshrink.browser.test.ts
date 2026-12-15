/**
 * A `height="fill"` chart follows its box when the box shrinks after mount (Issue 5214): the engine
 * measures the box, and the box takes the item's height, so a sibling that grows (a table whose rows
 * arrive) leaves the chart at the item's new height and not at the first one.
 * Fixture: `../layout/fixture/kit-expr15-fillshrink-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import type { Viewport } from './shared'
import { openStory } from './page'

const DESKTOP: Viewport = { name: 'desktop', width: 1280, height: 900 }

const STORY = 'kit-expr15-fillshrink'

type Reading = { item: number; svg: number }

describe('a fill chart follows its box when the box shrinks', () => {
  for (const id of ['definite', 'capped']) {
    test(`${id} column: the chart redraws at the item's height after a sibling grows`, async () => {
      const page = await openStory(STORY, DESKTOP, 'reduce', 'fine')
      await page.raw.waitForSelector(`[data-testid="${id}"] svg`)
      await page.settle()
      const read = (): Promise<Reading> =>
        page.raw.evaluate((testid) => {
          const item = document.querySelector(`[data-testid="${testid}-item"]`)!
          const svg = item.querySelector('svg')!
          return {
            item: item.getBoundingClientRect().height,
            svg: svg.getBoundingClientRect().height,
          }
        }, id)
      const before = await read()
      await page.raw.evaluate(() =>
        (window as unknown as { growSiblings: () => void }).growSiblings(),
      )
      await page.settle()
      await page.raw.waitForTimeout(300)
      const after = await read()
      expect(after.item).toBeLessThan(before.item)
      expect(Math.abs(after.svg - after.item)).toBeLessThanOrEqual(1)
    })
  }
})
