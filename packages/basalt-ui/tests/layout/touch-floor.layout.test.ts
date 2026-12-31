/**
 * Every part a thumb presses answers over 44x44 on a touch tablet (`hasTouch`, `isMobile`), read by
 * what `elementFromPoint` answers, so an invisible overlay that widens a small control counts.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import type { TouchFloorSpec } from './fixture/v3/scenarios/touch-floor'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'

acquireShellTarget()
const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const LYING: Viewport = { name: 'tablet lying', width: 1280, height: 800 }
const STANDING: Viewport = { name: 'tablet standing', width: 800, height: 1280 }

const spec = (touchFloor: NonNullable<TouchFloorSpec['touchFloor']>): TouchFloorSpec => ({
  sections: [],
  touchFloor,
})

/** Every control the thumb cannot hit: less than 44 px in one direction around its middle. */
const small = (p: LayoutPage): Promise<string[]> =>
  p.raw.evaluate(() => {
    const MIN = 44
    const CONTROLS =
      'a[href], button, input:not([type=hidden]), textarea, [role=button], [role=tab], [role=radio], [role=combobox], [role=option], tr[tabindex]'
    const out: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>(CONTROLS)) {
      const style = getComputedStyle(el)
      if (el.matches(':disabled') || style.visibility === 'hidden') continue
      if (el.tagName === 'INPUT' && el.tabIndex < 0) continue
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
      const box = el.getBoundingClientRect()
      if (box.width <= 1 || box.height <= 1) continue
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      const hits = (px: number, py: number): boolean => {
        const at = document.elementFromPoint(px, py)
        return at !== null && el.contains(at)
      }
      // under a sheet or a dialog: not there to be tapped
      if (!hits(x, y)) continue
      const reach = (dx: number, dy: number): number => {
        let n = 0
        while (n < MIN && hits(x + dx * (n + 1), y + dy * (n + 1))) n++
        return n
      }
      const who = (dx: number, dy: number): string => {
        const n = reach(dx, dy) + 1
        const at = document.elementFromPoint(x + dx * n, y + dy * n)
        return `${at?.tagName}{${at?.getAttribute('data-slot') ?? at?.parentElement?.getAttribute('data-slot')}}`
      }
      const wide = reach(-1, 0) + reach(1, 0)
      const high = reach(0, -1) + reach(0, 1)
      if (wide < MIN - 2 || high < MIN - 2) {
        const slot = el.closest('[data-slot]')?.getAttribute('data-slot') ?? ''
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? ''
        out.push(
          `${el.tagName.toLowerCase()}{${slot}} "${name}" ${Math.round(box.width)}x${Math.round(box.height)} answers ${wide}x${high} L ${reach(-1, 0)} ${who(-1, 0)} R ${reach(1, 0)} ${who(1, 0)} U ${reach(0, -1)} ${who(0, -1)} D ${reach(0, 1)} ${who(0, 1)}`,
        )
      }
    }
    return out
  })

layout('touch tablet: every pressable part answers over 44x44', () => {
  for (const viewport of [LYING, STANDING]) {
    for (const [name, options] of [
      ['parts, rail open', { rail: 'expanded' }],
      ['parts, rail folded', { rail: 'collapsed' }],
      ['dense rail open', { rail: 'expanded', dense: true }],
      ['dense rail folded', { rail: 'collapsed', dense: true }],
      ['rail list', { rail: 'expanded', list: true }],
      ['windowed table', { virtual: true }],
      ['top layout', { top: true }],
      ['split page', { split: true }],
      ['command palette', { palette: true }],
    ] as const) {
      test(`${viewport.name}: ${name}`, async () => {
        const p = await openFixture(spec(options), viewport)
        await p.raw.waitForSelector('[data-slot="shell-header"]')
        if (options.palette === true)
          await p.raw.waitForSelector('[data-slot="command-palette"] input')
        expect(await small(p)).toEqual([])
        const short = await p.raw.$$eval(
          '[data-slot="table-body"] [data-slot="table-row"]',
          (els) =>
            els
              .map((el) => Math.round(el.getBoundingClientRect().height))
              .filter((h) => h > 0 && h < 44),
        )
        expect(short).toEqual([])
        const off = await p.raw.$$eval('[data-basalt-hit]', (els) =>
          els.flatMap((el) => {
            const s = getComputedStyle(el, '::after')
            const centre = el.getBoundingClientRect().width / 2
            if (centre === 0) return [] // not drawn at this layout
            return s.translate === '-50% -50%' && Math.abs(Number.parseFloat(s.left) - centre) <= 2
              ? []
              : [`${s.left} of ${centre} ${s.translate}`]
          }),
        )
        expect(off).toEqual([])
      })
    }
  }
})

/** The drawn sizes of the rail's one-line rows: destinations, search, settings and account. */
const railRows = (p: LayoutPage): Promise<{ widths: number[]; heights: number[] }> =>
  p.raw.evaluate(() => {
    const boxes = [
      ...document.querySelectorAll(
        '[data-slot="shell-rail-row"], [data-slot="shell-rail-search"], [data-slot="shell-rail-footer"] button',
      ),
    ]
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.height > 0)
    return {
      widths: [...new Set(boxes.map((box) => Math.round(box.width)))],
      heights: [...new Set(boxes.map((box) => Math.round(box.height)))],
    }
  })

const openRail = async (
  options: NonNullable<TouchFloorSpec['touchFloor']>,
  pointer: 'fine' | 'coarse',
) => {
  const p = await openFixture(spec(options), LYING, '/', 'reduce', pointer)
  await p.raw.waitForSelector('[data-slot="shell-rail-row"]')
  return railRows(p)
}

layout('denseRail: 28 px by mouse, 44 by touch', () => {
  test('by mouse, open: 28 px high; without the setting 32', async () => {
    expect((await openRail({ rail: 'expanded', dense: true }, 'fine')).heights).toEqual([28])
    expect((await openRail({ rail: 'expanded' }, 'fine')).heights).toEqual([32])
  })

  test('by mouse, folded: 28 px squares', async () => {
    const rows = await openRail({ rail: 'collapsed', dense: true }, 'fine')
    expect(rows).toEqual({ widths: [28], heights: [28] })
  })

  test('by touch: 44 px open and folded', async () => {
    expect((await openRail({ rail: 'expanded', dense: true }, 'coarse')).heights).toEqual([44])
    const folded = await openRail({ rail: 'collapsed', dense: true }, 'coarse')
    expect(folded).toEqual({ widths: [44], heights: [44] })
  })
})

layout('rail list: the label line and a head at 28 px by mouse, 44 by touch', () => {
  for (const [pointer, high] of [
    ['fine', 28],
    ['coarse', 44],
  ] as const) {
    test(`${pointer} pointer`, async () => {
      const p = await openFixture(
        spec({ rail: 'expanded', list: true }),
        LYING,
        '/',
        'reduce',
        pointer,
      )
      await p.raw.waitForSelector('[data-slot="shell-rail-list-head"]')
      const heights = await p.raw.$$eval(
        '[data-slot="shell-rail-list"] h2, [data-slot="shell-rail-list-head"]',
        (els) =>
          els.map((el) => {
            const line = el.closest('[data-rail-list-item]') ?? el.parentElement!
            return Math.round(line.getBoundingClientRect().height)
          }),
      )
      expect(heights).toEqual([high, high])
    })
  }
})

layout('railOpens="over" on a touch tablet lying', () => {
  test('the rail of icons opens over the page and a press outside closes it', async () => {
    const p = await openFixture(spec({ over: true }), LYING)
    await p.raw.waitForSelector('[data-slot="shell-main"]')
    const widths = () =>
      p.raw.evaluate(() => ({
        rail: Math.round(
          document.querySelector('[data-slot="shell-rail"]')!.getBoundingClientRect().width,
        ),
        main: Math.round(
          document.querySelector('[data-slot="shell-main"]')!.getBoundingClientRect().width,
        ),
      }))
    const folded = await widths()
    expect(folded.rail).toBe(48)
    await p.raw.locator('[data-slot="shell-rail-toggle"] button').tap()
    await p.settle()
    const open = await widths()
    expect(open.rail).toBeGreaterThan(200)
    expect(open.main).toBe(folded.main)
    expect(await small(p)).toEqual([])
    await p.raw.touchscreen.tap(900, 500)
    await p.settle()
    expect((await widths()).rail).toBe(48)
    await p.raw.locator('[data-slot="shell-rail-toggle"] button').tap()
    await p.raw.locator('[data-slot="shell-rail-row"]:has-text("Runs")').first().tap()
    await p.settle()
    expect((await widths()).rail).toBe(48)
    // The destination already shown closes it too: no pathname changes.
    await p.raw.locator('[data-slot="shell-rail-toggle"] button').tap()
    await p.raw.locator('[data-slot="shell-rail-row"][aria-current="page"]').first().tap()
    await p.settle()
    expect((await widths()).rail).toBe(48)
  })
})
