/**
 * `PanelRail` as a screen's frame (`fixture/v3/scenarios/panel-rail.ts`): a 56 px rail at the end
 * edge; a panel that pushes the screen from a room of 1280 px and floats over it below; a width of
 * 320 to 560 px; a panel that is the window less the bar, so its body ends at the window's edge
 * scrolled or not; an opening in which the panel and the screen move on one spring and nothing moves
 * under reduced motion; and no rail on a phone, where the open panel is a sheet. What the part does
 * with its handle is `src/page/panel-rail.test.tsx`'s.
 *
 * v3 only.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import type { PanelRailSpec } from './fixture/v3/scenarios/panel-rail'
import { LAYOUT_TARGET } from './shell-slots'
import { PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const layout = ready && LAYOUT_TARGET === 'v3' ? describe : describe.skip

const SPEC: PanelRailSpec = { sections: [], panelRail: {} }
const STRIP = '[data-slot="panel-rail-strip"]'
const PANEL = '[data-slot="panel-rail-panel"]'
const BODY = `${PANEL} [data-slot="scroll-area"]`
const SURFACE = '[data-testid="surface"]'
const HANDLE = `${PANEL} [data-panel="handle"]`
const button = (id: string): string => `${STRIP} button[data-panel="${id}"]`

const at = (width: number, height = 800): Viewport => ({ name: `${width}`, width, height })
const open = (viewport: Viewport, motion: 'reduce' | 'no-preference' = 'reduce') =>
  openFixture(SPEC, viewport, '/', motion, 'fine')

type Page = Awaited<ReturnType<typeof openFixture>>

const near = (a: number, b: number): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(1)
}

const centre = async (page: Page): Promise<number> => {
  const box = (await page.box('surface', SURFACE)).box
  return box.left + box.width / 2
}

layout('PanelRail: the rail and the push', () => {
  test('a 56 px rail stands at the end edge under the bar, with no panel', async () => {
    const page = await open(at(1280))
    const strip = (await page.box('strip', STRIP)).box
    near(strip.width, 56)
    near(strip.right, 1280)
    near(strip.top, 64)
    expect(await page.count(PANEL)).toBe(0)
  })

  test('at a room of 1280 px a 400 px panel pushes the screen', async () => {
    const page = await open(at(1280))
    const before = await centre(page)
    await page.raw.click(button('topics'))
    const panel = (await page.box('panel', PANEL)).box
    near(panel.width, 400)
    near(panel.right, 1280 - 56)
    near(await centre(page), before - 200)
    expect(await page.count(`${PANEL}[data-state="docked"]`)).toBe(1)
  })

  test('at 1279 px it floats over the screen, which stays where it was', async () => {
    const page = await open(at(1279))
    const before = await centre(page)
    await page.raw.click(button('topics'))
    const panel = (await page.box('panel', PANEL)).box
    near(panel.width, 400)
    near(panel.right, 1279 - 56)
    near(await centre(page), before)
    expect(await page.count(`${PANEL}[data-state="overlay"]`)).toBe(1)
  })

  test('the handle takes it from 320 to 560 px, by keyboard and by pointer', async () => {
    const page = await open(at(1800))
    await page.raw.click(button('topics'))
    const width = async (): Promise<number> => (await page.box('panel', PANEL)).box.width
    await page.raw.focus(HANDLE)
    await page.raw.keyboard.press('Home')
    near(await width(), 320)
    await page.raw.keyboard.press('End')
    near(await width(), 560)
    await page.raw.keyboard.press('Enter')
    near(await width(), 400)
    const handle = (await page.box('handle', HANDLE)).box
    await page.raw.mouse.move(handle.left + 2, 300)
    await page.raw.mouse.down()
    await page.raw.mouse.move(handle.left - 98, 300, { steps: 4 })
    await page.raw.mouse.up()
    near(await width(), 500)
    await page.raw.mouse.dblclick(handle.left - 98, 300)
    near(await width(), 400)
  })
})

layout('PanelRail: the panel is the window less the bar', () => {
  for (const height of [800, 600]) {
    test(`at ${height} px its body ends at the window's edge, scrolled or not, and scrolls`, async () => {
      const page = await open(at(1280, height))
      await page.raw.click(button('insights'))
      for (const scroll of [0, 100_000]) {
        const box = await page.raw.evaluate(
          ({ to, body, panel }) => {
            window.scrollTo(0, to)
            const area = document.querySelector(body) as HTMLElement
            const heading = document.querySelector(`${panel} h2`) as HTMLElement
            return {
              bottom: area.getBoundingClientRect().bottom,
              title: heading.getBoundingClientRect().top,
              hidden: area.scrollHeight - area.clientHeight,
              page: window.scrollY,
            }
          },
          { to: scroll, body: BODY, panel: PANEL },
        )
        if (scroll > 0) expect(box.page).toBeGreaterThan(0)
        near(box.bottom, height)
        expect(box.title).toBeGreaterThanOrEqual(64)
        expect(box.hidden).toBeGreaterThan(0)
      }
    })
  }

  test('another panel starts at its top', async () => {
    const page = await open(at(1280))
    await page.raw.click(button('insights'))
    await page.raw.evaluate((body) => {
      ;(document.querySelector(body) as HTMLElement).scrollTop = 300
    }, BODY)
    await page.raw.click(button('people'))
    expect(await page.raw.evaluate((body) => document.querySelector(body)!.scrollTop, BODY)).toBe(0)
  })
})

type Frame = {
  /** The panel's left edge, the screen's centre and the marker's top. */
  panel: number
  surface: number
  marker: number
  opacity: number
  /** How many panel contents are in the body, and the page's width. */
  layers: number
  page: number
}

/** Clicks `id`'s button and reads each frame for 900 ms. */
async function frames(page: Page, id: string): Promise<Frame[]> {
  // The strip's buttons follow the first paint.
  await page.raw.waitForSelector(button(id))
  return page.raw.evaluate(
    async ({ click, panel, surface, body }) => {
      ;(document.querySelector(click) as HTMLElement).click()
      const out: Frame[] = []
      const start = performance.now()
      while (performance.now() - start < 900) {
        await new Promise((r) => requestAnimationFrame(() => r(0)))
        const box = document.querySelector(panel)
        const area = document.querySelector(surface)!.getBoundingClientRect()
        out.push({
          panel: box?.getBoundingClientRect().left ?? -1,
          surface: area.left + area.width / 2,
          marker:
            document.querySelector('[data-slot="panel-rail-marker"]')?.getBoundingClientRect()
              .top ?? -1,
          opacity: box === null ? 0 : Number(getComputedStyle(box).opacity),
          layers: document.querySelector(`${body} > div > div`)?.childElementCount ?? 0,
          page: document.documentElement.scrollWidth,
        })
      }
      return out
    },
    { click: button(id), panel: PANEL, surface: SURFACE, body: BODY },
  )
}

layout('PanelRail: motion', () => {
  test('an opening slides the panel in from the rail while the screen slides, and the page never widens', async () => {
    const page = await open(at(1280), 'no-preference')
    const seen = await frames(page, 'topics')
    const first = seen[0]!
    const last = seen.at(-1)!
    expect(first.panel).toBeGreaterThan(last.panel + 100)
    expect(first.surface).toBeGreaterThan(last.surface + 50)
    // One spring: at every frame the two have gone the same share of their way.
    const share = (frame: Frame, key: 'panel' | 'surface'): number =>
      (frame[key] - last[key]) / (key === 'panel' ? 400 : 200)
    for (const frame of seen)
      expect(Math.abs(share(frame, 'panel') - share(frame, 'surface'))).toBeLessThan(0.1)
    expect(Math.max(...seen.map((frame) => frame.page))).toBeLessThanOrEqual(1280)
  })

  test('under reduced motion nothing moves: the panel only fades', async () => {
    const page = await open(at(1280), 'reduce')
    const seen = await frames(page, 'topics')
    const last = seen.at(-1)!
    for (const frame of seen) {
      near(frame.panel, last.panel)
      near(frame.surface, last.surface)
    }
    expect(seen[0]!.opacity).toBeLessThan(1)
    expect(last.opacity).toBe(1)
  })

  test('on a switch the marker slides to its button and the two contents cross-fade', async () => {
    const page = await open(at(1280), 'no-preference')
    await page.raw.click(button('people'))
    await page.raw.waitForTimeout(700)
    const seen = await frames(page, 'insights')
    const last = seen.at(-1)!
    expect(seen[0]!.marker).toBeLessThan(last.marker - 20)
    expect(seen[0]!.layers).toBe(2)
    expect(last.layers).toBe(1)
    for (const frame of seen) near(frame.panel, last.panel)
  })
})

layout('PanelRail on a phone', () => {
  test('draws no rail, and an opened panel is a bottom sheet', async () => {
    const page = await openFixture(SPEC, PHONE)
    expect(await page.count(STRIP)).toBe(0)
    await page.tap('[data-testid="help"]')
    const sheet = (await page.box('sheet', '[data-slot="sheet-content"]')).box
    near(sheet.width, PHONE.width)
    near(sheet.bottom, PHONE.height)
  })
})
