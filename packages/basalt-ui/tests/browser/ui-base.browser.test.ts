/**
 * P5a (docs/v3/concepts/primitives-distribution.md section 4, rows 24-26 and 30): the `ScrollArea`,
 * `Separator`, `Skeleton`, `Spinner` and `Kbd` primitives in real Chrome at 1440, 768, 390 and 320.
 * Asserted here because happy-dom has no geometry and no animations: a skeleton is exactly the
 * height of the text it stands for (the skeleton floor, ported from the 2.x table), a spinner leaves
 * its line as tall as it was, nothing animates under `prefers-reduced-motion: reduce` and a
 * skeleton pulses without it, the scroller is a tab stop only while it scrolls (and can then be
 * scrolled from the keyboard), the separators are one hairline, and axe finds nothing serious or
 * critical.
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { axeViolations } from './axe'
import { DESKTOP_1440, PHONE, PHONE_SMALL, TABLET_768 } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_SMALL]

async function open(
  viewport: Viewport,
  motion: 'reduce' | 'no-preference' = 'reduce',
): Promise<LayoutPage> {
  const page = await openStory('ui-base', viewport, motion, 'fine')
  await page.raw.waitForSelector('[data-slot="scroll-area"]')
  await page.settle()
  return page
}

const heightOf = (page: LayoutPage, id: string): Promise<number> =>
  page.raw.evaluate(
    (sel) => document.querySelector(`[data-testid="${sel}"]`)!.getBoundingClientRect().height,
    id,
  )

const tabindexOf = (page: LayoutPage, id: string): Promise<string | null> =>
  page.raw.getAttribute(`[data-testid="${id}"]`, 'tabindex')

describe('ScrollArea, Separator, Skeleton, Spinner and Kbd', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('a Skeleton box equals the height of the text it stands for', async () => {
        const page = await open(viewport)
        for (const size of ['sm', 'lg']) {
          const text = await heightOf(page, `ui-text-${size}`)
          const box = await heightOf(page, `ui-skel-${size}`)
          expect(box, `skeleton ${size}`).toBe(text)
        }
        expect(await heightOf(page, 'ui-skel-lg')).toBeGreaterThan(
          await heightOf(page, 'ui-skel-sm'),
        )
      })

      test('a Skeleton with a height is that many px high', async () => {
        const page = await open(viewport)
        expect(await heightOf(page, 'ui-skel-block')).toBe(96)
      })

      test('a CardLink covers its card and leaves the inset its gutter', async () => {
        const page = await open(viewport)
        expect(await heightOf(page, 'ui-card-link')).toBe(await heightOf(page, 'ui-card-plain'))
        const boxes = await page.raw.evaluate(() => {
          const card = document.querySelector('[data-testid="ui-card-link"]')!
          const top = card.getBoundingClientRect().top
          const link = card.querySelector('[data-slot="card-link"]')!.getBoundingClientRect()
          return {
            card: card.getBoundingClientRect().height,
            link: link.height,
            gutter: card.querySelector('[data-slot="inset"]')!.getBoundingClientRect().top - top,
          }
        })
        expect(boxes.link).toBe(boxes.card)
        expect(boxes.gutter).toBeGreaterThan(0)
      })

      test('a CardLink takes a click on a CardPhase body and leaves a raised button its own', async () => {
        const page = await open(viewport)
        const hits = await page.raw.evaluate(() => {
          const card = document.querySelector('[data-testid="ui-card-phase"]')!
          card.scrollIntoView({ block: 'center' })
          const hit = (selector: string): string => {
            const box = card.querySelector(selector)!.getBoundingClientRect()
            const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)!
            return at.getAttribute('data-slot') ?? at.tagName
          }
          return { body: hit('[data-slot="card-phase"]'), button: hit('button') }
        })
        expect(hits).toEqual({ body: 'card-link', button: 'BUTTON' })
      })

      test('a Spinner leaves its line as tall as it was and is one line high', async () => {
        const page = await open(viewport)
        expect(await heightOf(page, 'ui-line-spin')).toBe(await heightOf(page, 'ui-line-plain'))
        expect(await heightOf(page, 'ui-spin')).toBe(await heightOf(page, 'ui-line-plain'))
      })

      test('the scroller is a tab stop only while it scrolls', async () => {
        const page = await open(viewport)
        expect(await tabindexOf(page, 'ui-scroll-fit')).toBeNull()
        expect(await tabindexOf(page, 'ui-scroll-long')).toBe('0')
        expect(await tabindexOf(page, 'ui-scroll-wide')).toBe('0')
        expect(await tabindexOf(page, 'ui-scroll-grow')).toBeNull()
      })

      test('a scroller that grows past its box becomes a tab stop', async () => {
        const page = await open(viewport)
        await page.raw.click('[data-testid="ui-grow"]')
        await page.raw.waitForFunction(
          () =>
            document.querySelector('[data-testid="ui-scroll-grow"]')?.getAttribute('tabindex') ===
            '0',
        )
        expect(await tabindexOf(page, 'ui-scroll-grow')).toBe('0')
      })

      test('the separators are one hairline and the vertical one fills its row', async () => {
        const page = await open(viewport)
        const h = await page.raw.evaluate(() => {
          const r = document.querySelector('[data-testid="ui-sep-h"]')!.getBoundingClientRect()
          return [r.width, r.height]
        })
        expect(h[1]).toBe(1)
        expect(h[0]).toBeGreaterThan(100)
        const v = await page.raw.evaluate(() => {
          const r = document.querySelector('[data-testid="ui-sep-v"]')!.getBoundingClientRect()
          const row = document.querySelector('[data-testid="ui-row"]')!.getBoundingClientRect()
          return { w: r.width, h: r.height, rowH: row.height }
        })
        expect(v.w).toBe(1)
        expect(v.h).toBe(v.rowH)
      })

      test('the page does not scroll sideways and the wide scroller keeps its own overflow', async () => {
        const page = await open(viewport)
        const { scrollWidth, wideScrolls } = await page.raw.evaluate(() => {
          const wide = document.querySelector<HTMLElement>('[data-testid="ui-scroll-wide"]')!
          return {
            scrollWidth: document.documentElement.scrollWidth,
            wideScrolls: wide.scrollWidth > wide.clientWidth,
          }
        })
        expect(scrollWidth).toBeLessThanOrEqual(page.viewport.width)
        expect(wideScrolls).toBe(true)
      })

      test('axe finds nothing serious or critical', async () => {
        const page = await open(viewport)
        // The file picker is the recipe's shape, a file input inside its button, which axe reads as
        // nested controls; only its keys are under test here.
        const violations = await axeViolations(page, axeSource, {
          context: { exclude: [['[data-testid="ui-picker"]']] },
        })
        expect(
          violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`),
        ).toEqual([])
      })
    })
  }

  describe('motion, desktop', () => {
    const running = (page: LayoutPage): Promise<number> =>
      page.raw.evaluate(() =>
        [
          ...document.querySelectorAll(
            '[data-slot="skeleton"], [data-slot="spinner"], [data-slot="spinner"] svg',
          ),
        ].reduce((n, el) => n + el.getAnimations().length, 0),
      )

    test('no CSS animation runs under reduced motion', async () => {
      const page = await open(DESKTOP_1440, 'reduce')
      expect(await running(page)).toBe(0)
    })

    test('the same primitives do animate when motion is allowed', async () => {
      const page = await open(DESKTOP_1440, 'no-preference')
      expect(await running(page)).toBeGreaterThanOrEqual(3)
    })
  })

  describe('keyboard, desktop', () => {
    test('a focused scroller scrolls with the arrow keys and paints a solid outline', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.focus('[data-testid="ui-scroll-long"]')
      await page.raw.keyboard.press('Shift+Tab')
      await page.raw.keyboard.press('Tab')
      expect(await page.computed('[data-testid="ui-scroll-long"]', 'outline-style')).toBe('solid')
      await page.raw.keyboard.press('ArrowDown')
      await page.raw.keyboard.press('ArrowDown')
      await page.raw.waitForFunction(
        () => document.querySelector('[data-testid="ui-scroll-long"]')!.scrollTop > 0,
      )
    })

    test('a Button drawn as a file picker label takes focus, Enter and Space', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.focus('[data-testid="ui-picker"]')
      expect(
        await page.raw.evaluate(() => document.activeElement?.getAttribute('data-testid')),
      ).toBe('ui-picker')
      for (const [key, opened] of [
        ['Enter', '1'],
        [' ', '2'],
      ] as const) {
        await page.raw.keyboard.press(key)
        await page.raw.waitForSelector(`[data-testid="ui-picker"][data-opened="${opened}"]`)
      }
    })

    test('tabbing skips a scroller that fits', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.focus('[data-testid="ui-scroll-long"]')
      await page.raw.keyboard.press('Shift+Tab')
      expect(
        await page.raw.evaluate(() => document.activeElement?.getAttribute('data-testid')),
      ).not.toBe('ui-scroll-fit')
    })
  })

  test('Mod prints a key cap and the Kbd has a hairline border', async () => {
    const page = await open(DESKTOP_1440)
    const text = await page.raw.evaluate(
      () => document.querySelector('[data-testid="ui-kbd-mod"]')!.textContent,
    )
    expect(['⌘', 'Ctrl']).toContain(text ?? '')
    expect(await page.computed('[data-testid="ui-kbd-key"]', 'border-top-width')).toBe('1px')
  })
})
