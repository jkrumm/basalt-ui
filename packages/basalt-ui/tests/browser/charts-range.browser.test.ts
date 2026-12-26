/**
 * `compare` in real Chrome: a drag marks a stretch and shows its read-out, Shift and the arrows
 * extend it, Zoom writes the window handle, Escape clears, and a touch drag marks nothing.
 *
 * The page is the gallery story `charts-range` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

const READOUT = '[data-range-readout]'
const SVG = '[data-testid="cr-chart"] svg.ts-chart'

async function open(): Promise<LayoutPage> {
  const page = await openStory('charts-range', DESKTOP_1440, 'reduce')
  await page.raw.waitForSelector(SVG)
  await page.quiesce()
  return page
}

const box = (page: LayoutPage) =>
  page.raw.$eval(SVG, (el) => {
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  })

async function drag(page: LayoutPage, from: number, to: number): Promise<void> {
  const plot = await box(page)
  const y = plot.top + plot.height / 2
  await page.raw.mouse.move(plot.left + plot.width * from, y)
  await page.raw.mouse.down()
  await page.raw.mouse.move(plot.left + plot.width * to, y, { steps: 8 })
  await page.raw.mouse.up()
  await page.settle()
}

const dates = (page: LayoutPage) => page.raw.textContent('[data-range-dates]')

describe('a chart with compare', () => {
  test('a drag shows the read-out without the tooltip, and Escape clears it', async () => {
    const page = await open()
    await drag(page, 0.3, 0.6)
    await page.raw.waitForSelector(READOUT)
    expect(await page.raw.textContent('[data-range-change]')).toMatch(/^\+\d+ \(\+[\d.]+%\)$/)
    expect(await page.raw.textContent('[data-range-mean]')).toMatch(/^mean \d/)
    expect(await page.count('.ts-chart-tooltip:popover-open')).toBe(0)
    await page.raw.screenshot({ path: '/tmp/charts-range-11799.png', fullPage: false })
    await page.raw.keyboard.press('Escape')
    await page.raw.waitForSelector(READOUT, { state: 'detached' })
  })

  test('data that leaves the stretch behind keeps the tooltip', async () => {
    const page = await open()
    await drag(page, 0.3, 0.6)
    await page.raw.waitForSelector(READOUT)
    await page.raw.click('[data-testid="cr-swap"]')
    await page.raw.waitForSelector(READOUT, { state: 'detached' })
    await page.quiesce()
    const plot = await box(page)
    await page.raw.mouse.move(plot.left + plot.width * 0.5, plot.top + plot.height / 2)
    await page.raw.waitForSelector('.ts-chart-tooltip', { state: 'visible' })
  })

  test('Shift and ArrowLeft extends the stretch and Zoom writes both days', async () => {
    const page = await open()
    await drag(page, 0.4, 0.6)
    await page.raw.waitForSelector(READOUT)
    const before = await dates(page)
    const plot = await box(page)
    // The keys start from the focused point, inside the stretch.
    await page.raw.mouse.move(plot.left + plot.width * 0.5, plot.top + plot.height / 2)
    await page.settle()
    await page.raw.keyboard.press('Shift+ArrowLeft')
    await page.settle()
    expect(await dates(page)).not.toBe(before)
    await page.raw.click(`${READOUT} button`)
    await page.raw.waitForSelector(READOUT, { state: 'detached' })
    const written = JSON.parse((await page.raw.textContent('[data-testid="cr-window"]'))!)
    expect(written.preset).toBe('custom')
    expect(written.from).toMatch(/^2026-09-\d\d$/)
    expect(written.to > written.from).toBe(true)
  })

  test('the keys alone mark from the focused point', async () => {
    const page = await open()
    await page.raw.focus(`[data-testid="cr-chart"] [tabindex="0"]`)
    await page.raw.keyboard.press('ArrowLeft')
    await page.raw.keyboard.press('Shift+ArrowLeft')
    await page.raw.keyboard.press('Shift+ArrowLeft')
    await page.raw.waitForSelector(READOUT)
    await page.raw.keyboard.press('Escape')
    await page.raw.waitForSelector(READOUT, { state: 'detached' })
  })

  test('a touch drag marks nothing', async () => {
    const page = await open()
    await page.raw.evaluate(() => {
      const svg = document.querySelector('[data-testid="cr-chart"] svg.ts-chart')!
      const r = svg.getBoundingClientRect()
      const send = (type: string, at: number) =>
        svg.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 7,
            pointerType: 'touch',
            isPrimary: true,
            clientX: r.left + r.width * at,
            clientY: r.top + r.height / 2,
          }),
        )
      send('pointerdown', 0.3)
      send('pointermove', 0.6)
      send('pointerup', 0.6)
      send('pointerdown', 0.5)
      send('pointerup', 0.5)
    })
    await page.settle()
    expect(await page.count(READOUT)).toBe(0)

    // Nor does a finger on an edge of a stretch a mouse left move it.
    await drag(page, 0.3, 0.6)
    await page.raw.waitForSelector(READOUT)
    const before = await dates(page)
    await page.raw.evaluate(() => {
      const edge = document.querySelector('[data-range-handle="end"]')!
      const r = edge.getBoundingClientRect()
      const send = (type: string, x: number) =>
        edge.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 8,
            pointerType: 'touch',
            isPrimary: true,
            clientX: x,
            clientY: r.top + r.height / 2,
          }),
        )
      send('pointerdown', r.left + r.width / 2)
      send('pointermove', r.left + 120)
      send('pointerup', r.left + 120)
    })
    await page.settle()
    expect(await dates(page)).toBe(before)
  })
})
