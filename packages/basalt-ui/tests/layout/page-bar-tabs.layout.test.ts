/**
 * The page bar's view row with more in it than it holds: the playground's parts table (saved views,
 * search, filter, layout toggle, two actions) beside the open rail. Every view tab and `+ View` is
 * either whole or behind an arrow that scrolls to it, and no action lies over them.
 *
 * It serves `apps/playground/dist`, which `make check` and CI build before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage, Viewport } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const VIEWPORTS: readonly Viewport[] = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'narrow desktop', width: 1100, height: 900 },
]

let server: PlaygroundServer | undefined

beforeAll(() => {
  if (ready) server = servePlayground('page-bar-tabs')
}, BUILD_BUDGET_MS)

afterAll(() => server?.stop())

async function openParts(viewport: Viewport): Promise<LayoutPage> {
  const page = await openDocument('<!doctype html><html><body></body></html>', viewport, {
    pointer: 'fine',
  })
  await page.raw.goto(new URL('/ref/parts', server!.url).href)
  await page.raw.getByRole('tab', { name: /^Catalogue/ }).waitFor({ state: 'attached' })
  await page.raw.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.settle()
  return page
}

/** The strip's boxes: the list's clip, each tab against it, the arrows and what ends the strip. */
const read = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const home = document.querySelector<HTMLElement>('[data-slot="page-bar-tabs"]')!
    const list = home.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
    const clip = list.getBoundingClientRect()
    const add = home.querySelector<HTMLElement>('[aria-label="Add view"]')!.getBoundingClientRect()
    const end = document.querySelector('[data-slot="page-bar-end"]')!
    return {
      whole: [...list.querySelectorAll('[role="tab"]')].map((tab) => {
        const box = tab.getBoundingClientRect()
        return box.left >= clip.left - 1 && box.right <= clip.right + 1
      }),
      arrows: [...home.querySelectorAll<HTMLElement>('[data-slot="page-bar-tabs-arrow"]')].map(
        (arrow) => arrow.dataset['side'],
      ),
      addRight: add.right,
      endLeft: Math.min(...[...end.children].map((child) => child.getBoundingClientRect().left)),
    }
  })

layout('PageBar: a view row too full for the band', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.width}: every view is reached by the arrows, and nothing covers + View`, async () => {
      const page = await openParts(viewport)
      const first = await read(page)
      expect(first.whole.length).toBe(6)
      expect(first.addRight, '+ View ends before the row actions').toBeLessThanOrEqual(
        first.endLeft,
      )
      expect(first.whole.every(Boolean), 'the fixture overflows').toBe(false)
      expect(first.arrows).toEqual(['right'])

      const seen = first.whole.slice()
      for (let press = 0; press < 6; press++) {
        const arrow = page.raw.locator(
          '[data-slot="page-bar-tabs-arrow"][data-side="right"] button',
        )
        if ((await arrow.count()) === 0) break
        await arrow.click()
        await page.settle()
        ;(await read(page)).whole.forEach((whole, i) => {
          seen[i] ||= whole
        })
      }
      expect(seen.every(Boolean), 'each tab was whole at some stop').toBe(true)
      const last = await read(page)
      expect(last.whole.at(-1), 'the last view is whole at the end').toBe(true)
      expect(last.arrows).toEqual(['left'])
    })

    test(`${viewport.width}: a tab the arrow keys reach is not under an arrow`, async () => {
      const page = await openParts(viewport)
      await page.raw.getByRole('tab', { name: /^All rows/ }).focus()
      for (const key of [
        ...Array<string>(5).fill('ArrowRight'),
        ...Array<string>(5).fill('ArrowLeft'),
      ]) {
        await page.raw.keyboard.press(key)
        await page.settle()
        const covered = await page.raw.evaluate(() => {
          const tab = document.activeElement!.getBoundingClientRect()
          return [...document.querySelectorAll('[data-slot="page-bar-tabs-arrow"] button')].filter(
            (arrow) => {
              const box = arrow.getBoundingClientRect()
              return box.left < tab.right - 1 && box.right > tab.left + 1
            },
          ).length
        })
        expect(covered, key).toBe(0)
      }
    })
  }
})
