/**
 * Bars on a time axis (`x.end`) with values on the marks, on the Charts page's 24 h card: the part hours
 * are as wide as they are long, the pointer writes the values apart from each other, and a press, a drag
 * and the keys give a slot or two ends, by mouse and by touch.
 *
 * It serves `apps/playground/dist`, which `make check` and CI build before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { chromium } from 'playwright-core'
import type { Browser, Locator, Page } from 'playwright-core'
import { readTestBrowser, testBrowserOptions } from '../support/test-browser'
import { closeLayoutSuite, CLOSE_BUDGET_MS, initLayoutSuite } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let server: PlaygroundServer | undefined
let browser: Browser | undefined

beforeAll(async () => {
  if (!ready) return
  server = servePlayground('slot-axis')
  browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
}, BUILD_BUDGET_MS)

afterAll(async () => {
  server?.stop(true)
  await browser?.close()
}, CLOSE_BUDGET_MS)

/** The clock's own chart; the two below it are its presence lanes. */
const chart = (card: Locator, at = 0): Locator => card.locator('[data-basalt-chart]').nth(at)

async function open(touch: boolean): Promise<{ page: Page; card: Locator }> {
  const context = await browser!.newContext({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto(`${server!.url.origin}/charts`)
  const card = page.locator('[data-slot="card"]', { hasText: 'Last 24 hours' })
  await chart(card).locator('.ts-chart__rect rect').first().waitFor()
  await chart(card).scrollIntoViewIfNeeded()
  return { page, card }
}

type Box = { x: number; y: number; width: number; height: number }

/** The bars, left to right. */
const bars = async (card: Locator): Promise<Box[]> => {
  const boxes = await chart(card)
    .locator('.ts-chart__rect rect')
    .evaluateAll((nodes) =>
      nodes.map((n) => {
        const { x, y, width, height } = n.getBoundingClientRect()
        return { x, y, width, height }
      }),
    )
  return boxes.filter((b) => b.height > 0 && b.width < 100).toSorted((a, b) => a.x - b.x)
}

/** The value labels painted now, with their boxes. */
const painted = (card: Locator): Promise<(Box & { text: string })[]> =>
  chart(card)
    .locator('svg text')
    .evaluateAll((nodes) =>
      nodes.flatMap((n) => {
        const paint = getComputedStyle(n).fill
        if (paint === 'rgba(0, 0, 0, 0)' || paint === 'transparent') return []
        if (n.closest('.ts-chart__text') === null) return []
        const { x, y, width, height } = n.getBoundingClientRect()
        return [{ x, y, width, height, text: n.textContent ?? '' }]
      }),
    )

const period = (card: Locator): Promise<string> =>
  card.locator('[data-slot="card"], :scope').first().innerText()

const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height - 4 })

layout('bars on a time axis', () => {
  test('a part hour is as wide as it is long, and no box follows the pointer', async () => {
    const { page, card } = await open(false)
    const all = await bars(card)
    // 25 slots, of which two hold nothing to draw: 40 min first, 20 min last.
    const whole = all[5]!.width
    expect(all[0]!.width / whole).toBeCloseTo(2 / 3, 1)
    expect(all.at(-1)!.width / whole).toBeCloseTo(1 / 3, 1)

    const at = middle(all[10]!)
    await page.mouse.move(at.x, at.y)
    await page.waitForTimeout(150)
    const labels = await painted(card)
    // The range, at work, the usual value and shipped, each on its own mark.
    expect(labels).toHaveLength(4)
    for (const [i, a] of labels.entries())
      for (const b of labels.slice(i + 1))
        expect(a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1).toBe(true)
    expect(await page.locator('[role="tooltip"]:visible').count()).toBe(0)
    await page.context().close()
  })

  test('a count is steps and a mean a line, a lane is full or a foot, now ends the line', async () => {
    const { page, card } = await open(false)
    // At work is a count, drawn as steps; the usual value is a mean and joins the slots' middles.
    const lines = await chart(card)
      .locator('path[fill="none"]')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d') ?? ''))
    const drawn = lines.map((d) =>
      [...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]),
    )
    // Steps draw two points a slot, a joined line one.
    const stepped = drawn.filter((points) => points.length >= 48)
    expect(stepped).toHaveLength(1)
    const joined = drawn.filter((points) => points.length > 1 && points.length < 48)
    expect(joined).toHaveLength(1)
    expect(
      joined[0]!.some(
        ([x, y], i) => i > 0 && x !== joined[0]![i - 1]![0] && y !== joined[0]![i - 1]![1],
      ),
    ).toBe(true)
    // The band and the area lie under the bars.
    const order = await chart(card)
      .locator('svg')
      .first()
      .evaluate((s) =>
        [...s.querySelectorAll('.ts-chart__area path, .ts-chart__rect rect')].map((n) =>
          n.tagName.toLowerCase(),
        ),
      )
    expect(order.lastIndexOf('path')).toBeLessThan(order.indexOf('rect'))
    const joins = await chart(card)
      .locator('path[fill="none"]')
      .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).strokeLinejoin))
    expect(joins).toEqual(['round', 'miter'])
    for (const points of stepped)
      for (const [i, [x, y]] of points.entries())
        if (i > 0) expect(x === points[i - 1]![0] || y === points[i - 1]![1]).toBe(true)

    const heights = await chart(card, 1)
      .locator('.ts-chart__rect rect')
      .evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().height)))
    const lit = heights.filter((h) => h > 0)
    expect(lit).toHaveLength(5)
    expect(lit.filter((h) => h === 6)).toHaveLength(2)
    expect(new Set(lit).size).toBe(2)

    const dot = await chart(card).locator('circle[r="3.5"]').boundingBox()
    const plot = await chart(card).locator('.ts-chart__rect').first().boundingBox()
    expect(dot!.x + dot!.width).toBeGreaterThan(plot!.x + plot!.width - 4)
    await page.context().close()
  })

  test('an hour with nothing to draw still takes the pointer', async () => {
    const { page, card } = await open(false)
    const unlit = (await bars(card))[4]!
    const lane = (await chart(card, 2).boundingBox())!
    await page.mouse.move(middle(unlit).x, lane.y + 10)
    await page.waitForTimeout(150)
    // The clock follows: its values are written over the hour under the pointer, not over a lit one.
    const labels = await painted(card)
    expect(labels.length).toBeGreaterThan(0)
    for (const label of labels)
      expect(Math.abs(label.x + label.width / 2 - middle(unlit).x)).toBeLessThan(unlit.width)
    await page.screenshot({ path: '/tmp/12653-unlit.png' })
    await page.context().close()
  })

  test('the slot holding the pointer takes it, to its last pixels beside a short one', async () => {
    const { page, card } = await open(false)
    const all = await bars(card)
    const whole = all.at(-2)!
    await page.mouse.click(whole.x + whole.width - 1, whole.y + whole.height - 4)
    await page.waitForTimeout(150)
    expect(await period(card)).toContain('09:00 – 10:00')
    await page.context().close()
  })

  test('a press gives the slot, a drag its two ends, the keys both', async () => {
    const { page, card } = await open(false)
    const all = await bars(card)
    await page.mouse.click(middle(all[0]!).x, middle(all[0]!).y)
    await page.waitForTimeout(150)
    expect(await period(card)).toContain('10:20 – 11:00')

    const [from, to] = [middle(all[3]!), middle(all[5]!)]
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    const dragged = await period(card)
    expect(dragged).toContain('13:00 – 17:00')

    await page.keyboard.press('Escape')
    await chart(card).locator('.ts-chart svg, .ts-chart').first().focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(100)
    expect((await painted(card)).length).toBeGreaterThan(0)
    expect(await card.locator('[data-basalt-chart-said]').innerText()).toMatch(/Shipped \d/)
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(150)
    expect(await period(card)).toMatch(/\d\d:\d\d – \d\d:\d\d/)
    await page.context().close()
  })

  test('a tap gives the slot and writes its values, a second tap the two ends', async () => {
    const { page, card } = await open(true)
    const all = await bars(card)
    await page.touchscreen.tap(middle(all[3]!).x, middle(all[3]!).y)
    await page.waitForTimeout(200)
    expect(await period(card)).toContain('13:00 – 14:00')
    expect((await painted(card)).length).toBeGreaterThan(0)
    await page.touchscreen.tap(middle(all[5]!).x, middle(all[5]!).y)
    await page.waitForTimeout(200)
    expect(await period(card)).toContain('13:00 – 17:00')
    await page.context().close()
  })
})
