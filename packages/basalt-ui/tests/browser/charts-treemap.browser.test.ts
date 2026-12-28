/**
 * `Treemap` (Issue 7466) in real Chrome at 390 and 1440 px: painted areas follow the values, no two
 * tiles overlap or leave the plot, a label never spills its tile, the tail is still drawn, the
 * arrowed tile is ringed with its tooltip, and the schemes both paint.
 *
 * The page is the gallery story `charts-treemap` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440, PHONE } from './shared'
import type { Viewport } from './shared'

const CATEGORIES = 40
const COUNTS = [
  412, 268, 190, 141, 118, 96, 74, 61, 52, 44, 37, 31, 27, 23, 20, 17, 15, 13, 11, 10, 9, 8, 7, 7,
  6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1,
]
const TILE = 'rect[data-ts-key^="basalt-treemap:node"]:not([data-ts-key$=":ring"])'

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-treemap', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector(`[data-testid="tm-age"] svg ${TILE}`)
  await page.settle()
  return page
}

type Box = { l: number; t: number; r: number; b: number }
type Probe = {
  svg: Box
  tiles: (Box & { key: string })[]
  labels: (Box & { key: string; text: string })[]
}

const probe = (page: LayoutPage, card: string): Promise<Probe> =>
  page.raw.evaluate(
    ({ card, tile }) => {
      const box = (el: Element) => {
        const r = el.getBoundingClientRect()
        return { l: r.left, t: r.top, r: r.right, b: r.bottom }
      }
      const svg = document.querySelector(`[data-testid="${card}"] svg.ts-chart`)!
      const key = (el: Element) => el.getAttribute('data-ts-key') ?? ''
      return {
        svg: box(svg),
        tiles: [...svg.querySelectorAll(tile)].map((el) => ({ ...box(el), key: key(el) })),
        labels: [...svg.querySelectorAll('text[data-ts-key*=":line"]')].map((el) => ({
          ...box(el),
          key: key(el),
          text: el.textContent ?? '',
        })),
      }
    },
    { card, tile: TILE },
  )

const overlap = (a: Box, b: Box): boolean =>
  a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5

describe('treemap', () => {
  for (const viewport of [PHONE, DESKTOP_1440]) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('every category is drawn and areas follow the values within 2 percent', async () => {
        const page = await open(viewport)
        const { tiles } = await probe(page, 'tm-status')
        expect(tiles).toHaveLength(CATEGORIES)
        const areas = tiles.map((t) => (t.r - t.l) * (t.b - t.t)).toSorted((a, b) => b - a)
        const painted = areas.reduce((sum, a) => sum + a, 0)
        const total = COUNTS.reduce((sum, c) => sum + c, 0)
        for (const [i, area] of areas.entries())
          expect(Math.abs(area / painted - COUNTS[i]! / total), `tile ${i}`).toBeLessThan(0.02)
      })

      test('no two tiles overlap and none leaves the plot', async () => {
        const page = await open(viewport)
        for (const card of ['tm-status', 'tm-teams', 'tm-age']) {
          const { svg, tiles } = await probe(page, card)
          for (const [i, a] of tiles.entries()) {
            expect(a.l >= svg.l - 0.5 && a.r <= svg.r + 0.5, `${card} ${a.key} x`).toBe(true)
            expect(a.t >= svg.t - 0.5 && a.b <= svg.b + 0.5, `${card} ${a.key} y`).toBe(true)
            for (const b of tiles.slice(i + 1))
              expect(overlap(a, b), `${card} ${a.key} meets ${b.key}`).toBe(false)
          }
        }
      })

      test('a label stays inside its tile; a tile narrower than its text draws none', async () => {
        const page = await open(viewport)
        for (const card of ['tm-status', 'tm-teams', 'tm-age']) {
          const { tiles, labels } = await probe(page, card)
          const byKey = new Map(tiles.map((t) => [t.key, t]))
          for (const label of labels) {
            const tile = byKey.get(label.key.replace(/:line\d$/, ''))!
            expect(label.l, `${card} "${label.text}"`).toBeGreaterThanOrEqual(tile.l - 0.5)
            expect(label.r, `${card} "${label.text}"`).toBeLessThanOrEqual(tile.r + 0.5)
            expect(label.b, `${card} "${label.text}"`).toBeLessThanOrEqual(tile.b + 0.5)
          }
          const named = new Set(labels.map((l) => l.key.replace(/:line\d$/, '')))
          expect(named.size, card).toBeGreaterThan(0)
          expect(named.size, card).toBeLessThan(tiles.length)
        }
      })

      test('the arrowed tile is ringed and reads in the tooltip; Escape lets go', async () => {
        const page = await open(viewport)
        const svg = '[data-testid="tm-status"] svg.ts-chart'
        await page.raw.focus(svg)
        await page.raw.keyboard.press('ArrowRight')
        await page.raw.waitForSelector(`${svg} rect[data-ts-key$=":ring"]`)
        await page.raw.waitForFunction(() =>
          document.querySelector('.ts-chart-tooltip')?.textContent?.includes('Login'),
        )
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector(`${svg} rect[data-ts-key$=":ring"]`, { state: 'detached' })
      })

      test('a pointer reads the tile under it', async () => {
        const page = await open(viewport)
        const tile = page.raw.locator(`[data-testid="tm-status"] svg ${TILE}`).nth(2)
        await tile.scrollIntoViewIfNeeded()
        await tile.hover()
        await page.raw.waitForFunction(() =>
          document.querySelector('.ts-chart-tooltip')?.textContent?.includes('Invoices'),
        )
      })

      test('a long name wraps at its underscores inside the tile, with its count', async () => {
        const page = await open(viewport)
        const { tiles, labels } = await probe(page, 'tm-wrap')
        expect(tiles).toHaveLength(1)
        const tile = tiles[0]!
        const name = 'SF_APPLICATION_ID_MISSING'
        const texts = labels.map((l) => l.text)
        const count = texts.indexOf('12')
        expect(count, 'the count follows the name').toBeGreaterThan(1)
        expect(texts.slice(0, count).join(''), 'every piece of the name, none cut').toBe(name)
        for (const label of labels) {
          expect(label.l).toBeGreaterThanOrEqual(tile.l - 0.5)
          expect(label.r).toBeLessThanOrEqual(tile.r + 0.5)
          expect(label.b).toBeLessThanOrEqual(tile.b + 0.5)
        }
      })

      test('nothing pushes the page sideways', async () => {
        const page = await open(viewport)
        const over = await page.raw.evaluate(
          (width) => document.documentElement.scrollWidth - width,
          page.viewport.width,
        )
        expect(over).toBeLessThanOrEqual(0.5)
      })
    })
  }

  test('two cards of one row plot at one height, with or without a state legend', async () => {
    const page = await open(DESKTOP_1440)
    const plot = (card: string) =>
      page.raw.evaluate((card) => {
        const svg = document.querySelector(`[data-testid="${card}"] svg.ts-chart`)!
        return svg.getBoundingClientRect().height
      }, card)
    const [plain, chips] = [await plot('tm-plain'), await plot('tm-chips')]
    expect(chips).toBeGreaterThan(100)
    expect(Math.abs(plain - chips)).toBeLessThanOrEqual(0.5)
  })

  test('a state legend that does not fit one row leaves the plot height alone', async () => {
    const page = await open(DESKTOP_1440)
    const read = (card: string) =>
      page.raw.evaluate((card) => {
        const root = document.querySelector(`[data-testid="${card}"]`)!
        const rows = root
          .querySelector('[data-basalt-chart-legend]')!
          .getBoundingClientRect().height
        return { plot: root.querySelector('svg.ts-chart')!.getBoundingClientRect().height, rows }
      }, card)
    const [plain, chips] = [await read('tm-plain-narrow'), await read('tm-chips-narrow')]
    expect(Math.abs(plain.rows - chips.rows), 'one row, wrapped or not').toBeLessThanOrEqual(0.5)
    expect(Math.abs(plain.plot - chips.plot)).toBeLessThanOrEqual(0.5)
  })

  test('both schemes paint every tile with label ink that reads on it', async () => {
    const page = await open(DESKTOP_1440)
    const seen: string[] = []
    for (const scheme of ['light', 'dark']) {
      const worst = await page.raw.evaluate(
        async ({ scheme, tile }) => {
          document.documentElement.setAttribute('data-theme', scheme)
          document.documentElement.style.colorScheme = scheme
          await new Promise((done) => setTimeout(done, 600))
          const canvas = document.createElement('canvas').getContext('2d', {
            willReadFrequently: true,
          })!
          const rgb = () => [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3)
          const paint = (color: string, alpha = 1) => {
            canvas.globalAlpha = alpha
            canvas.fillStyle = color
            canvas.fillRect(0, 0, 1, 1)
          }
          const light = (channels: number[]) => {
            const [r, g, b] = channels.map((c) =>
              c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4,
            )
            return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
          }
          const face = getComputedStyle(document.body).backgroundColor
          let ratio = Infinity
          let tiles = ''
          for (const card of ['tm-status', 'tm-teams', 'tm-age']) {
            const svg = document.querySelector(`[data-testid="${card}"] svg.ts-chart`)!
            for (const rect of svg.querySelectorAll<SVGRectElement>(tile)) {
              const style = getComputedStyle(rect)
              const label = svg.querySelector(`[data-ts-key="${rect.dataset['tsKey']}:line0"]`)
              paint(face)
              paint(style.fill, Number(style.fillOpacity))
              const under = light(rgb())
              tiles += `${rgb()};`
              if (!label) continue
              paint(getComputedStyle(label).fill)
              const ink = light(rgb())
              ratio = Math.min(ratio, (Math.max(ink, under) + 0.05) / (Math.min(ink, under) + 0.05))
            }
          }
          return { ratio, tiles }
        },
        { scheme, tile: TILE },
      )
      expect(worst.ratio, scheme).toBeGreaterThanOrEqual(4.5)
      seen.push(worst.tiles)
    }
    expect(seen[0]).not.toBe(seen[1])
  })

  test('tiles move between two data states, and snap under reduced motion', async () => {
    for (const motion of ['no-preference', 'reduce'] as const) {
      const page = await openStory('charts-treemap', DESKTOP_1440, motion, 'fine')
      await page.raw.waitForSelector(`[data-testid="tm-status"] svg ${TILE}`)
      await page.raw.waitForTimeout(600)
      // Every width the first tile takes, one reading per frame, from the click on. The engine's glide
      // reads its clock from each frame's timestamp, so on a loaded host the frames it gets depend on
      // what the host paints in the glide's 200 ms. Here the frame clock steps 1/60 s per frame: the glide gets the
      // same frames on any host. The real frame clock is restored after.
      const widths = await page.raw.evaluate(async () => {
        const read = () =>
          Math.round(
            document
              .querySelector('[data-testid="tm-status"] rect[data-ts-key$="tile:Checkout errors"]')!
              .getBoundingClientRect().width,
          )
        const real = window.requestAnimationFrame.bind(window)
        const queue: FrameRequestCallback[] = []
        const seen = [read()]
        window.requestAnimationFrame = (frame) => {
          queue.push(frame)
          return queue.length
        }
        try {
          document.querySelector<HTMLButtonElement>('[data-testid="tm-next"]')!.click()
          // React commits the click on a later task, after any delay on a loaded host. So pump frames
          // until the width has changed and the engine asks for no more; a reduced-motion chart snaps
          // and never asks. The cap only ends a chart that never moves.
          const deadline = performance.now() + 10_000
          let clock = 0
          while (performance.now() < deadline) {
            if (queue.length === 0) {
              if (read() !== seen[0]) break
              await new Promise((done) => setTimeout(done, 0))
              continue
            }
            clock += 1000 / 60
            for (const frame of queue.splice(0)) frame(clock)
            seen.push(read())
          }
          seen.push(read())
        } finally {
          window.requestAnimationFrame = real
        }
        return [...new Set(seen)]
      })
      if (motion === 'reduce') expect(widths, motion).toHaveLength(2)
      else expect(widths.length, motion).toBeGreaterThan(3)
    }
  })
})
