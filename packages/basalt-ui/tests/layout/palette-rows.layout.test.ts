/**
 * The command palette in real Chrome: the highlighted row is told from its neighbours, the list takes
 * the field's width, and Escape gives the focus back to what had it.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { ux } from '../../src/testing/ux'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const DESKTOP: Viewport = { name: 'expanded', width: 1440, height: 900 }
const PHONE: Viewport = { name: 'phone', width: 390, height: 844 }
const OPENER = '[data-testid="opener"]'
const THEMES = ['light', 'dark'] as const

const html = new Map<(typeof THEMES)[number], string>()

beforeAll(async () => {
  if (!ready) return
  for (const theme of THEMES) {
    html.set(
      theme,
      await compileFixtureDocument({
        name: 'palette-rows',
        css: join(FIXTURE_DIR, 'palette-rows.css'),
        entry: join(FIXTURE_DIR, 'palette-rows-fixture.tsx'),
        define: DEFINE_PROCESS_ENV,
        theme,
      }),
    )
  }
})

/** The palette opened from the keyboard, the highlight three rows down. */
async function openDown(theme: (typeof THEMES)[number], viewport: Viewport): Promise<LayoutPage> {
  const page = await openDocument(html.get(theme)!, viewport, { pointer: 'fine' })
  await page.raw.focus(OPENER)
  await page.raw.keyboard.press('Enter')
  await page.raw.waitForSelector('[data-name="option-row"][data-highlighted]')
  for (let i = 0; i < 3; i += 1) await page.raw.keyboard.press('ArrowDown')
  await page.settle()
  return page
}

layout('command palette rows', () => {
  for (const theme of THEMES) {
    test(`the highlighted row carries a bar at 3:1 against its fill and its neighbours, ${theme}`, async () => {
      const page = await openDown(theme, DESKTOP)
      const seen = (await page.raw.evaluate(() => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        const context = canvas.getContext('2d', { willReadFrequently: true })!
        // The colors painted over one another, as the screen mixes them.
        const luminance = (...layers: string[]): number => {
          context.clearRect(0, 0, 1, 1)
          for (const layer of layers) {
            context.fillStyle = layer
            context.fillRect(0, 0, 1, 1)
          }
          const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((byte) => {
            const channel = byte / 255
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
          })
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
        }
        const ratio = (a: number, b: number): number =>
          (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        const fill = (element: Element): string => getComputedStyle(element).backgroundColor
        const row = document.querySelector('[data-name="option-row"][data-highlighted]')!
        const panel = fill(row.closest('[data-name="dialog-content"]')!)
        const bar = getComputedStyle(row, '::before')
        const rows = [...document.querySelectorAll('[data-name="option-row"]')]
        const at = rows.indexOf(row)
        const ink = luminance(panel, bar.backgroundColor)
        return {
          at,
          width: Number.parseFloat(bar.width),
          againstFill: ratio(ink, luminance(panel, fill(row))),
          againstNeighbours: [rows[at - 1]!, rows[at + 1]!].map((other) => ({
            bar: getComputedStyle(other, '::before').content,
            ratio: ratio(ink, luminance(panel, fill(other))),
          })),
        }
      })) as {
        at: number
        width: number
        againstFill: number
        againstNeighbours: { bar: string; ratio: number }[]
      }
      expect(seen.at).toBe(3)
      expect(seen.width).toBeGreaterThanOrEqual(3)
      expect(seen.againstFill).toBeGreaterThanOrEqual(3)
      for (const neighbour of seen.againstNeighbours) {
        expect(neighbour.bar).toBe('none')
        expect(neighbour.ratio).toBeGreaterThanOrEqual(3)
      }
    })
  }

  for (const viewport of [DESKTOP, PHONE]) {
    test(`a row is as wide as the search field, ${viewport.name}`, async () => {
      const page = await openDown('light', viewport)
      // The box that holds the input draws the field's border.
      const field = await page.box('field', '[data-slot="command-palette"] :has(> input)')
      const row = await page.box('row', '[data-name="option-row"][data-highlighted]')
      expect(Math.abs(row.box.width - field.box.width)).toBeLessThanOrEqual(2)
    })
  }

  test('a row the arrows scroll to stands above the fade', async () => {
    const page = await openDown('light', DESKTOP)
    for (let i = 0; i < 12; i += 1) await page.raw.keyboard.press('ArrowDown')
    await page.settle()
    // The fade holds here, with more rows below.
    expect(await page.computed('[data-name="option-list"]', 'mask-size')).toBe('100% 100%')
    const row = await page.box('row', '[data-name="option-row"][data-highlighted]')
    const list = await page.box('list', '[data-name="option-list"]')
    // 40 px of fade at the list's bottom edge.
    expect(row.box.y + row.box.height).toBeLessThanOrEqual(list.box.y + list.box.height - 39)
  })

  test('Escape gives the focus back to the opener, with its ring', async () => {
    const page = await openDocument(html.get('light')!, DESKTOP, { pointer: 'fine' })
    await ux.focusReturns(page.raw, { open: OPENER })
    const outline = await page.computed(OPENER, 'outline-style')
    expect(outline).toBe('solid')
  })
})
