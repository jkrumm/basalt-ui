/**
 * A `height="fill"` chart follows its box when the box shrinks after mount (Issue 5214): the engine
 * measures the box, and the box takes the item's height, so a sibling that grows (a table whose rows
 * arrive) leaves the chart at the item's new height and not at the first one.
 * Fixture: `fixture/kit-expr15-fillshrink-fixture.tsx`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec
const DESKTOP: Viewport = { name: 'desktop', width: 1280, height: 900 }

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('fillshrink', 'expr15')
})
afterAll(() => doc?.cleanup())

type Reading = { item: number; svg: number }

layout('a fill chart follows its box when the box shrinks', () => {
  for (const id of ['definite', 'capped']) {
    test(`${id} column: the chart redraws at the item's height after a sibling grows`, async () => {
      const page = await openFixture(EMPTY_SPEC, DESKTOP, doc?.path ?? '', 'reduce', 'fine')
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
