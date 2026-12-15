/**
 * The `/charts` gallery's patterns in real Chrome at 1440: two charts on one cursor that both paint
 * their readout, a rich tooltip row (change, status, reference), a line colored by a second value on a
 * log right axis with its ramp legend, events and extremes, a waterfall's floating bars, a range
 * navigator's brush on its window handle, and a heat grid's data rows. Asserted here because
 * happy-dom has no layout, no gradients and no pointer.
 *
 * The page is the gallery story `charts-gallery` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

async function open(): Promise<LayoutPage> {
  const page = await openStory('charts-gallery', DESKTOP_1440, 'reduce')
  for (const id of ['g-linked-a', 'g-cycle', 'g-waterfall', 'g-navigator', 'g-heatmap'])
    await page.raw.waitForSelector(`[data-testid="${id}"] svg.ts-chart`)
  await page.settle()
  return page
}

/** Points the mouse at a share of a probe's plot svg, after scrolling it into view. */
async function pointAt(page: LayoutPage, testId: string, fx: number, fy: number): Promise<void> {
  await page.raw.evaluate((id) => {
    document.querySelector(`[data-testid="${id}"] svg.ts-chart`)!.scrollIntoView({
      block: 'center',
      behavior: 'instant',
    })
  }, testId)
  await page.quiesce()
  const at = await page.raw.evaluate(
    ({ id, fx, fy }) => {
      const r = document
        .querySelector(`[data-testid="${id}"] svg.ts-chart`)!
        .getBoundingClientRect()
      return { x: r.left + r.width * fx, y: r.top + r.height * fy }
    },
    { id: testId, fx, fy },
  )
  await page.raw.mouse.move(at.x, at.y)
  // The tooltip shows after its delay (`TOOLTIP_DELAY`) and the rich body mounts a frame later.
  await page.raw.waitForTimeout(450)
  await page.settle()
}

/** The text of every tooltip on screen, in document order. */
const tooltips = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.ts-chart-tooltip')]
      .filter((t) => !t.hidden && t.getBoundingClientRect().width > 0)
      .map((t) => t.innerText.replace(/\s+/g, ' ').trim()),
  )

describe('charts gallery patterns', () => {
  test('two charts on one cursor both paint the readout at the shared x', async () => {
    const page = await open()
    await pointAt(page, 'g-linked-a', 0.5, 0.5)
    const fromA = await tooltips(page)
    expect(fromA).toHaveLength(2)
    const titleOf = (text: string): string => text.split(/ (?:Load|Resting HR) /)[0] ?? ''
    expect(titleOf(fromA[0] ?? '')).toBe(titleOf(fromA[1] ?? ''))
    expect(fromA.some((t) => t.includes('Load'))).toBe(true)
    expect(fromA.some((t) => t.includes('Resting HR'))).toBe(true)

    await pointAt(page, 'g-linked-b', 0.25, 0.5)
    const fromB = await tooltips(page)
    expect(fromB).toHaveLength(2)
    expect(titleOf(fromB[0] ?? '')).toBe(titleOf(fromB[1] ?? ''))
    expect(titleOf(fromB[0] ?? '')).not.toBe(titleOf(fromA[0] ?? ''))
  })

  test('a rich row reads its change, its status and its reference', async () => {
    const page = await open()
    await pointAt(page, 'g-linked-b', 0.6, 0.5)
    const rich = (await tooltips(page)).find((t) => t.includes('Resting HR')) ?? ''
    expect(rich).toMatch(/bpm [\u25B2\u25BC\u2013] [+\u2212]?\d+\.\d%/)
    expect(rich).toMatch(/Strained|Rested/)
    expect(rich).toMatch(/7-day mean \d+\.\d bpm/)
    // The rich body draws the engine's surface itself: a padded, raised box in the tooltip's font.
    const surface = await page.raw.evaluate(() => {
      const tip = document.querySelector<HTMLElement>('.basalt-tip')
      if (tip === null) return null
      const s = getComputedStyle(tip)
      return { padding: Number.parseFloat(s.paddingTop), font: Number.parseFloat(s.fontSize) }
    })
    expect(surface?.padding).toBeGreaterThan(0)
    expect(surface?.font).toBeLessThanOrEqual(13)
  })

  test('a colorBy line strokes its ramp and the legend draws the ramp key', async () => {
    const page = await open()
    const cycle = await page.raw.evaluate(() => {
      const probe = document.querySelector('[data-testid="g-cycle"]')!
      const stroked = [...probe.querySelectorAll('path')].find((p) =>
        (p.getAttribute('stroke') ?? '').includes('basalt-ramp'),
      )
      const id = /url\(#([^)]+)\)/.exec(stroked?.getAttribute('stroke') ?? '')?.[1]
      const gradient = id === undefined ? null : probe.querySelector(`[id="${id}"]`)
      return {
        stops: gradient?.querySelectorAll('stop').length ?? 0,
        ramp: probe.querySelector('[data-legend-ramp]')?.textContent ?? '',
        text: probe.querySelector('svg.ts-chart')?.textContent ?? '',
      }
    })
    expect(cycle.stops).toBeGreaterThan(2)
    expect(cycle.ramp).toContain('Score')
    // The right axis is on decades.
    expect(cycle.text).toContain('$100')
    expect(cycle.text).toContain('$1000')
    expect(cycle.text).toContain('Halving')
    expect(cycle.text).toMatch(/High \S+/)
    expect(cycle.text).toMatch(/Low \S+/)
  })

  test('the extremes and the event caption sit inside the plot', async () => {
    const page = await open()
    const out = await page.raw.evaluate(() => {
      const svg = document.querySelector('[data-testid="g-cycle"] svg.ts-chart')!
      const frame = svg.getBoundingClientRect()
      return [...svg.querySelectorAll('text')]
        .filter((t) => /^(High|Low|Halving)/.test(t.textContent ?? ''))
        .map((t) => {
          const r = t.getBoundingClientRect()
          return r.top < frame.top - 0.5 || r.bottom > frame.bottom + 0.5 ? t.textContent : null
        })
        .filter((t) => t !== null)
    })
    expect(out).toEqual([])
  })

  test('the tooltip at an event names it', async () => {
    const page = await open()
    // The event sits on week 60 of 120: the middle of the x axis.
    await pointAt(page, 'g-cycle', 0.5, 0.5)
    const tip = (await tooltips(page)).join(' ')
    expect(tip).toContain('Halving')
  })

  test('waterfall steps float on the running total, the totals stand on the baseline', async () => {
    const page = await open()
    const bars = await page.raw.evaluate(() => {
      const svg = document.querySelector('[data-testid="g-waterfall"] svg.ts-chart')!
      return [...svg.querySelectorAll('path, rect')]
        .filter((el) =>
          el.closest('[data-ts-key]')?.getAttribute('data-ts-key')?.startsWith('bars'),
        )
        .map((el) => {
          const r = el.getBoundingClientRect()
          return { top: Math.round(r.top), bottom: Math.round(r.bottom) }
        })
        .filter((r) => r.bottom > r.top)
        .sort((a, b) => a.top - b.top)
    })
    expect(bars.length).toBe(5)
    const baseline = Math.max(...bars.map((b) => b.bottom))
    const standing = bars.filter((b) => Math.abs(b.bottom - baseline) <= 1)
    expect(standing.length).toBe(2)
    expect(bars.filter((b) => b.bottom < baseline - 2).length).toBe(3)
    const labels = await page.raw.evaluate(
      () => document.querySelector('[data-testid="g-waterfall"] svg.ts-chart')!.textContent ?? '',
    )
    expect(labels).toContain('+40')
    expect(labels).toContain('\u221225')
  })

  test('the navigator brush commits a custom window; a preset moves it back', async () => {
    const page = await open()
    const windowOf = (): Promise<string> =>
      page.raw.evaluate(
        () =>
          document.querySelector('[data-testid="g-navigator"]')!.getAttribute('data-window') ?? '',
      )
    expect(await windowOf()).toBe('1m 2026-12-01 2026-12-31')
    const handle = page.raw
      .locator('[data-testid="g-navigator"] [aria-label="Window start"]')
      .first()
    await handle.focus()
    await page.raw.keyboard.press('ArrowLeft')
    await page.settle()
    expect(await windowOf()).toMatch(/^custom /)
    await page.raw.locator('[data-testid="g-navigator"]').getByText('All', { exact: true }).click()
    await page.settle()
    expect(await windowOf()).toBe('all 2026-01-01 2026-12-31')
  })

  test('the data rows of a heat cell read its row average and its rank', async () => {
    const page = await open()
    await pointAt(page, 'g-heatmap', 0.55, 0.45)
    const tip = (await tooltips(page)).join(' ')
    expect(tip).toMatch(/(Mon|Tue|Wed) average/)
    expect(tip).toMatch(/Rank in row \d of 4/)
  })
})
