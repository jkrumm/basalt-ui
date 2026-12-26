/**
 * `DiffView` in real Chrome at 1800x1200 and 390x844, light and dark: two columns only from 840 px of
 * its own width, no sideways scroll of the page, added and removed told by a sign, every word at
 * 4.5:1 or more on the tinted line it sits on, and 5,000 changed lines with no task over 200 ms.
 * happy-dom has no geometry, no color computation and no long tasks.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  PHONE,
  closeLayoutSuite,
  compileFixtureDocument,
  expectNoHorizontalOverflow,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
const EMPTY_SPEC = { sections: [] } as FixtureSpec
/** Longer than this and the page does not answer a tap. */
const LONG_TASK_MS = 200

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'diff',
      css: join(FIXTURE_DIR, 'diff.css'),
      entry: join(FIXTURE_DIR, 'diff-fixture.tsx'),
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(viewport: Viewport, scheme: 'light' | 'dark', hash = ''): Promise<LayoutPage> {
  const page = await openFixture(
    EMPTY_SPEC,
    viewport,
    `${documentPath}${hash}`,
    'reduce',
    viewport === PHONE ? 'coarse' : 'fine',
  )
  await page.raw.evaluate(
    (theme) => document.documentElement.setAttribute('data-theme', theme),
    scheme,
  )
  return page
}

/** Waits until shiki colored the drawn lines of every renderer. */
async function highlighted(page: LayoutPage): Promise<void> {
  await page.raw.waitForFunction(
    () => {
      const hosts = [...document.querySelectorAll('diffs-container')]
      return (
        hosts.length > 0 &&
        hosts.every((host) => host.shadowRoot?.querySelector('[style*="--diffs-token"]'))
      )
    },
    undefined,
    { timeout: 20_000 },
  )
  await page.settle()
}

type Paint = { columns: number[]; signs: string[]; lowest: number; worst: string; colors: number }

/** What the renderers paint: their columns, the signs, and the weakest text on its background. */
async function paint(page: LayoutPage): Promise<Paint> {
  return page.raw.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    /** The painted color of `layers`, stacked bottom first, whatever color space they are written in. */
    const pixel = (layers: string[]): number[] => {
      context.clearRect(0, 0, 1, 1)
      for (const layer of layers) {
        context.fillStyle = layer
        context.fillRect(0, 0, 1, 1)
      }
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const luminance = (rgb: number[]): number => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const backgrounds = (el: Element | null): string[] => {
      const layers: string[] = []
      for (let at = el; at;) {
        layers.unshift(getComputedStyle(at).backgroundColor)
        at = at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null
      }
      return layers
    }
    let lowest = Number.POSITIVE_INFINITY
    let worst = ''
    const colors = new Set<string>()
    const columns: number[] = []
    const signs = new Set<string>()
    for (const host of document.querySelectorAll('diffs-container')) {
      const root = host.shadowRoot!
      columns.push(
        root.querySelectorAll('[data-code] > [data-content]').length ||
          root.querySelectorAll('[data-content]').length,
      )
      for (const line of root.querySelectorAll('[data-line-type^="change"][data-line]')) {
        signs.add(getComputedStyle(line, '::before').content)
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement
        if (!el || !node.textContent?.trim() || el.closest('style, svg, [data-icon-sprite]'))
          continue
        const style = getComputedStyle(el)
        if (el.getClientRects().length === 0 || style.visibility === 'hidden') continue
        const layers = backgrounds(el)
        const bg = luminance(pixel(layers))
        const fg = luminance(pixel([...layers, style.color]))
        const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05)
        colors.add(style.color)
        if (ratio < lowest) {
          lowest = ratio
          worst = `${node.textContent} ${style.color} on ${layers.join(' + ')}`
        }
      }
    }
    return { columns, signs: [...signs].toSorted(), lowest, worst, colors: colors.size }
  })
}

layout('DiffView in real Chrome', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`${viewport.name}, ${scheme}: columns, signs, contrast, no page scroll`, async () => {
        const page = await open(viewport, scheme)
        await highlighted(page)
        const painted = await paint(page)
        expect(painted.columns).toEqual(viewport === PHONE ? [1, 1] : [2, 1])
        expect(painted.signs).toEqual(['"+"', '"-"'])
        expect(painted.colors).toBeGreaterThan(3)
        expect(painted.lowest, painted.worst).toBeGreaterThanOrEqual(4.5)
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the diff views', viewport)
      })
    }
  }

  for (const viewport of [DESKTOP, PHONE]) {
    test(`${viewport.name}: 5,000 changed lines block no task over ${LONG_TASK_MS} ms`, async () => {
      const page = await open(viewport, 'light', '#big')
      await page.raw.evaluate(() => {
        const state = window as unknown as { longest: number }
        state.longest = 0
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            state.longest = Math.max(state.longest, entry.duration)
        }).observe({ entryTypes: ['longtask'] })
      })
      // a task made long on purpose: an observer that reports nothing would pass any budget
      const seen = await page.raw.evaluate(async () => {
        const state = window as unknown as { longest: number }
        await new Promise<void>((done) =>
          setTimeout(() => {
            const end = performance.now() + 80
            while (performance.now() < end);
            done()
          }),
        )
        await new Promise((done) => setTimeout(done, 100))
        const longest = state.longest
        state.longest = 0
        return longest
      })
      expect(seen).toBeGreaterThanOrEqual(50)
      await page.raw.click('#show')
      await page.raw.waitForFunction(
        () => document.querySelector('diffs-container')?.shadowRoot?.querySelector('[data-line]'),
        undefined,
        { timeout: 30_000 },
      )
      await page.settle()
      // scrolling draws the next windows
      await page.raw.evaluate(async () => {
        const box = document.querySelector('[data-slot="diff-view"] [data-shot-exclude] > div')!
        for (let step = 1; step <= 10; step++) {
          box.scrollTop = (box.scrollHeight * step) / 10
          await new Promise((done) => setTimeout(done, 100))
        }
      })
      const { longest, rows, total } = await page.raw.evaluate(() => {
        const root = document.querySelector('diffs-container')!.shadowRoot!
        const box = document.querySelector('[data-slot="diff-view"] [data-shot-exclude] > div')!
        return {
          longest: (window as unknown as { longest: number }).longest,
          rows: root.querySelectorAll('[data-line]').length,
          total: box.scrollHeight,
        }
      })
      // all 5,000 lines take their height, only a window of them is in the page
      expect(total).toBeGreaterThan(2500 * 20)
      expect(rows).toBeLessThan(2000)
      expect(longest).toBeLessThanOrEqual(LONG_TASK_MS)
    })
  }
})
