/**
 * `Photo` in real Chrome at 1440 and 390: a loaded picture, a missing one and a failing one share one
 * box (no layout shift), `fallback="none"` leaves the picture out, and a changed src tries again and
 * loads. Asserted here because happy-dom has no geometry and no network.
 */
import { describe, expect, test } from 'vitest'
import { DESKTOP_1440, PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'

const VIEWPORTS: Viewport[] = [DESKTOP_1440, PHONE]

async function open(viewport: Viewport) {
  const page = await openStory('ui-photo', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="retry"] [data-fallback]')
  // A failing image removes itself on the error event.
  await page.raw.waitForFunction(
    () => document.querySelector('[data-testid="broken"] img') === null,
  )
  await page.settle()
  return page
}

describe('Photo', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('a missing and a failing picture fill the box of a loaded one, with no layout shift', async () => {
        const page = await open(viewport)
        const boxes = await page.raw.evaluate(() =>
          ['plain', 'missing', 'broken'].map((id) => {
            const el = document.querySelector<HTMLElement>(
              `[data-testid="${id}"] [data-slot="photo"]`,
            )!
            const r = el.getBoundingClientRect()
            return {
              id,
              box: [r.width, r.height],
              loaded: el.hasAttribute('data-image'),
              fallback: el.querySelector('[data-fallback]') !== null,
              img: el.querySelector('img') !== null,
            }
          }),
        )
        const [plain, missing, broken] = boxes
        expect(plain).toMatchObject({ loaded: true, fallback: false, img: true })
        expect(missing).toMatchObject({ loaded: false, fallback: true, img: false })
        expect(broken).toMatchObject({ loaded: false, fallback: true, img: false })
        expect(missing?.box).toEqual(plain?.box)
        expect(broken?.box).toEqual(plain?.box)
      })

      test('fallback="none" leaves the picture out', async () => {
        const page = await open(viewport)
        const empty = await page.raw.evaluate(
          () => document.querySelector('[data-testid="none"]')?.childElementCount === 0,
        )
        expect(empty).toBe(true)
      })

      test('a natural picture keeps its size, shrinks to its container and crops nothing', async () => {
        const page = await open(viewport)
        await page.raw.waitForSelector('[data-testid="natural-small"] [data-image]')
        await page.raw.waitForSelector('[data-testid="natural-wide"] [data-image]')
        await page.settle()
        const sizes = await page.raw.evaluate(() =>
          ['natural-small', 'natural-wide'].map((id) => {
            const p = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
            const r = p.querySelector('img')!.getBoundingClientRect()
            return { width: r.width, height: r.height, room: p.getBoundingClientRect().width }
          }),
        )
        const [small, wide] = sizes
        expect(small).toMatchObject({ width: 40, height: 60 })
        expect(wide!.width).toBeCloseTo(Math.min(wide!.room, 2000), 0)
        expect(wide!.height).toBeCloseTo(wide!.width / 10, 0)
      })

      test('a failing natural picture leaves its fallback in the line and no image', async () => {
        const page = await open(viewport)
        await page.raw.waitForFunction(
          () => document.querySelector('[data-testid^="natural-broken"] img') === null,
        )
        await page.raw.waitForFunction(
          () => document.querySelector('[data-testid="natural-alt"] img') === null,
        )
        const state = await page.raw.evaluate(() => {
          const p = document.querySelector<HTMLElement>('[data-testid="natural-broken"]')!
          return {
            fallback: p.querySelector('[data-fallback] a')?.textContent,
            oneLine: p.getClientRects()[0]!.height < 30,
            alt: document.querySelector('[data-testid="natural-alt"]')?.textContent,
          }
        })
        expect(state).toEqual({ fallback: 'Shot', oneLine: true, alt: 'A missing screenshot' })
      })

      test('a changed src tries again and loads', async () => {
        const page = await open(viewport)
        await page.raw.click('button')
        await page.raw.waitForSelector('[data-testid="retry"] [data-image]')
        await page.settle()
        const state = await page.raw.evaluate(() => {
          const el = document.querySelector<HTMLElement>(
            '[data-testid="retry"] [data-slot="photo"]',
          )!
          const img = el.querySelector('img')!
          return {
            opacity: getComputedStyle(img).opacity,
            fills:
              img.getBoundingClientRect().width === el.getBoundingClientRect().width &&
              img.getBoundingClientRect().height === el.getBoundingClientRect().height,
            fallback: el.querySelector('[data-fallback]') !== null,
          }
        })
        expect(state).toEqual({ opacity: '1', fills: true, fallback: false })
      })
    })
  }
})
