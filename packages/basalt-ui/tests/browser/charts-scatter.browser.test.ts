/**
 * `Scatter` (plan row sites-lib-dots) in real Chrome: the pointer and a finger focus the point
 * nearest in both dimensions, arrow keys step the points from left to right, the linked list follows,
 * and no label lies over another or over a dot at 390 and 1280 px.
 *
 * The page is the gallery story `charts-scatter` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440, PHONE } from './shared'
import type { Viewport } from './shared'

const DESKTOP_1280: Viewport = { name: 'laptop', width: 1280, height: 800 }

async function open(viewport: Viewport, pointer: 'fine' | 'coarse'): Promise<LayoutPage> {
  const page = await openStory('charts-scatter', viewport, 'reduce', pointer)
  await page.raw.waitForSelector('[data-testid="sc-card"] svg [data-ts-key*="scatter-label"]')
  await page.settle()
  return page
}

/** Every dot and label box of the chart, in client px. */
const marks = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const root = document.querySelector('[data-testid="sc-card"] svg.ts-chart') as SVGSVGElement
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { l: r.left, t: r.top, r: r.right, b: r.bottom }
    }
    const dots = [
      ...root.querySelectorAll(
        'circle[data-ts-key^="shop"], circle[data-ts-key^="ops"], [data-ts-key*="shop"] circle, [data-ts-key*="ops"] circle',
      ),
    ]
    const labels = [...root.querySelectorAll('text')].filter((t) =>
      t.closest('[data-ts-key*="scatter-label"]'),
    )
    return {
      svg: box(root),
      dots: dots.map(box),
      labels: labels.map((t) => ({ text: t.textContent ?? '', ...box(t) })),
    }
  })

type Rect = { l: number; t: number; r: number; b: number }
// A text's box is its line box, a px or two past its glyphs.
const meet = (a: Rect, b: Rect): boolean =>
  a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 2 && b.t < a.b - 2

/** The centre of the dot of the route at `index` of its series, by its announced name. */
async function dotAt(page: LayoutPage, id: string): Promise<{ x: number; y: number }> {
  await page.raw.locator(`[data-testid="sc-row-${id}"]`).hover()
  await page.settle()
  const at = await page.raw.evaluate(() => {
    const lit = [...document.querySelectorAll('[data-testid="sc-card"] circle')].filter(
      (c) =>
        c.closest('[data-ts-key*=":focused"]') ??
        c.getAttribute('data-ts-key')?.includes(':focused'),
    )
    const r = lit[0]?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
  })
  if (!at) throw new Error(`LAYOUT: no focused dot for ${id}`)
  await page.raw.mouse.move(0, 0)
  await page.settle()
  return at
}

const readout = (page: LayoutPage) => page.raw.textContent('[data-testid="sc-readout"]')

describe('scatter', () => {
  for (const viewport of [PHONE, DESKTOP_1280, DESKTOP_1440]) {
    test(`labels clear each other and the dots at ${viewport.width} px`, async () => {
      const page = await open(viewport, viewport === PHONE ? 'coarse' : 'fine')
      const { svg, dots, labels } = await marks(page)
      expect(dots.length).toBeGreaterThanOrEqual(7)
      expect(labels.length).toBeGreaterThan(2)
      for (const [i, label] of labels.entries()) {
        expect(label.l, label.text).toBeGreaterThanOrEqual(svg.l - 0.5)
        expect(label.r, label.text).toBeLessThanOrEqual(svg.r + 0.5)
        for (const other of labels.slice(i + 1))
          expect(meet(label, other), `${label.text} over ${other.text}`).toBe(false)
        for (const dot of dots) expect(meet(label, dot), `${label.text} over a dot`).toBe(false)
      }
    })
  }

  test('the pointer focuses the nearest of two points sharing an x', async () => {
    const page = await open(DESKTOP_1280, 'fine')
    const search = await dotAt(page, 'search')
    const login = await dotAt(page, 'login')
    expect(Math.abs(search.x - login.x)).toBeLessThan(1)
    await page.raw.mouse.move(login.x + 6, login.y - 6, { steps: 3 })
    await page.settle()
    expect(await readout(page)).toBe('login')
    expect(await page.raw.textContent('.ts-chart-tooltip')).toContain('140')
    await page.raw.mouse.move(search.x, search.y + 10, { steps: 3 })
    await page.settle()
    expect(await readout(page)).toBe('search')
    // Outside every capture radius nothing is focused.
    await page.raw.mouse.move(search.x, (search.y + login.y) / 2, { steps: 3 })
    await page.settle()
    expect(await readout(page)).toBe('none')
  })

  test('a click selects the point nearest the pointer, past the lines and rings', async () => {
    const page = await open(DESKTOP_1280, 'fine')
    const login = await dotAt(page, 'login')
    await page.raw.mouse.click(login.x + 6, login.y - 6)
    await page.settle()
    expect(await page.raw.textContent('[data-testid="sc-picked"]')).toBe('login')
  })

  test('a finger focuses the point it taps', async () => {
    const page = await open(PHONE, 'coarse')
    expect(await readout(page)).toBe('none')
    // The tap helper's trial hovers first, and the crosshair it draws then covers the dot for its
    // actionability check (a real finger's event bubbles to the chart either way).
    await page.raw.evaluate(() => {
      const style = document.createElement('style')
      style.textContent =
        '.ts-chart__focus-layer, .ts-chart__focus-guide-layer { pointer-events: none }'
      document.head.append(style)
    })
    // `export`: the one route of 40 calls a day, the fourth of `ROUTES`, so its dot is keyed by its data index.
    await page.raw.tap('[data-testid="sc-card"] circle[data-ts-key$=":number:3"]')
    await page.settle()
    expect(await readout(page)).toBe('export')
    expect(await page.raw.textContent('.ts-chart-tooltip')).toContain('1,450')
  })

  test('arrow keys step the points from left to right and the tooltip follows', async () => {
    const page = await open(DESKTOP_1280, 'fine')
    await page.raw.focus('[data-testid="sc-card"] [role="group"][tabindex="0"]')
    const seen: (string | null)[] = []
    for (let i = 0; i < 4; i++) {
      await page.raw.keyboard.press('ArrowRight')
      await page.settle()
      seen.push(await readout(page))
    }
    // The axis is reversed: the busiest route is leftmost.
    expect(seen).toEqual(['health', 'search', 'login', 'cart'])
    expect(await page.raw.textContent('.ts-chart-tooltip')).toContain('cart')
  })
})
