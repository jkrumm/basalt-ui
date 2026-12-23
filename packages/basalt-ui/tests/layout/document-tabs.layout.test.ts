/**
 * `DocumentTabs` in real Chrome on a phone (390 and 430 px, a touch pointer) with 12 open documents:
 * every control (a tab, the close button, the overflow button) is at least 44 by 44 px, the document
 * never grows wider than the screen however many tabs are open, only the shown tab draws a close
 * button, and the overflow menu lists every tab and brings the chosen one into view. Asserted here
 * because happy-dom has no geometry, no scrolling and no touch. With one document, at 1440, 820 and
 * 390: a name of 25 characters is whole, and a longer, cut one is given in full by the tip on
 * keyboard focus and by the head of the menu a long press opens.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const PHONE_PLUS: Viewport = { name: 'iPhone 14 Pro Max', width: 430, height: 932 }
const VIEWPORTS: Viewport[] = [PHONE, PHONE_PLUS]

let html = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'document-tabs-layout-'))
  const cssOut = join(scratch, 'document-tabs.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'document-tabs.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`document-tabs: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'document-tabs-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`document-tabs: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>document-tabs</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openDocument(html, viewport, { pointer: 'coarse' })
  await page.raw.waitForSelector('[role="tab"]')
  await page.settle()
  return page
}

type Size = { what: string; width: number; height: number }

/** Every control the strip draws, by what it is, with its drawn size. */
const controls = (page: LayoutPage): Promise<Size[]> =>
  page.raw.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="document-tabs"] [role="tab"], [data-document-tab="close"], [data-slot="document-tabs"] > button[aria-label="More"]',
      ),
    ].map((el) => {
      const { width, height } = el.getBoundingClientRect()
      return { what: el.getAttribute('aria-label') ?? el.textContent ?? '', width, height }
    }),
  )

/** Whether the selected tab lies whole inside the strip's scrollport. */
const shownInView = (page: LayoutPage): Promise<boolean> =>
  page.raw.evaluate(() => {
    const tab = document.querySelector('[role="tab"][aria-selected="true"]')!
    const list = document.querySelector('[role="tablist"]')!.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    return box.left >= list.left - 1 && box.right <= list.right + 1
  })

for (const viewport of VIEWPORTS) {
  layout(`DocumentTabs at ${viewport.width}x${viewport.height}`, () => {
    test('every control is at least 44 by 44 px', async () => {
      const page = await open(viewport)
      const sizes = await controls(page)
      // 12 tabs, the close button of the shown one and the overflow button.
      expect(sizes).toHaveLength(14)
      const small = sizes.filter((s) => s.width < 43.5 || s.height < 43.5)
      expect(small).toEqual([])
    })

    test('the document is never wider than the screen', async () => {
      const page = await open(viewport)
      const scrollWidth = await page.raw.evaluate(() => document.documentElement.scrollWidth)
      expect(scrollWidth).toBe(viewport.width)
      // The strip scrolls sideways inside itself instead.
      const list = await page.raw.evaluate(() => {
        const el = document.querySelector<HTMLElement>('[role="tablist"]')!
        return { scroll: el.scrollWidth, client: el.clientWidth }
      })
      expect(list.scroll).toBeGreaterThan(list.client)
    })

    test('only the shown tab has a close button', async () => {
      const page = await open(viewport)
      expect(await page.count('[data-document-tab="close"]')).toBe(1)
      await page.raw.locator('[role="tab"]', { hasText: 'package.json' }).click()
      await page.settle()
      expect(await page.count('[data-document-tab="close"]')).toBe(1)
      expect(await page.raw.getByTestId('doc-active').textContent()).toBe('doc-3')
    })

    test('a tab the host shows from outside the strip is in view', async () => {
      const shown = html.replace(
        '<div id="root">',
        '<script>window.shown = "doc-11"</script><div id="root">',
      )
      const page = await openDocument(shown, viewport, { pointer: 'coarse' })
      await page.raw.waitForSelector('[role="tab"]')
      await page.settle()
      expect(await shownInView(page)).toBe(true)
    })

    test('the overflow menu opens, lists every tab and brings the chosen one into view', async () => {
      const page = await open(viewport)
      await page.raw.getByRole('button', { name: 'More' }).click()
      await page.raw.waitForSelector('[role="menuitemradio"]')
      expect(await page.count('[role="menuitemradio"]')).toBe(12)
      await page.raw.getByRole('menuitemradio', { name: 'changelog.md' }).click()
      await page.settle()
      expect(await page.raw.getByTestId('doc-active').textContent()).toBe('doc-11')
      expect(await shownInView(page)).toBe(true)
      expect(await page.raw.evaluate(() => document.documentElement.scrollWidth)).toBe(
        viewport.width,
      )
    })
  })
}

const TABLET: Viewport = { name: 'tablet 820', width: 820, height: 1180 }
const NAME = 'Warehouse management flow'
const LONG = 'Warehouse management flow for the second distribution centre, draft'

async function openLone(viewport: Viewport, name: string): Promise<LayoutPage> {
  const lone = html.replace(
    '<div id="root">',
    `<script>window.lone = ${JSON.stringify(name)}</script><div id="root">`,
  )
  const pointer = viewport.width >= DESKTOP_1440.width ? 'fine' : 'coarse'
  const page = await openDocument(lone, viewport, { pointer })
  await page.raw.waitForSelector('[role="tab"]')
  await page.settle()
  return page
}

/** Whether the tab's name is cut: its text is wider than the box that draws it. */
const isCut = (page: LayoutPage): Promise<boolean> =>
  page.raw.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[role="tab"] span.truncate')!
    return el.scrollWidth > el.clientWidth
  })

for (const viewport of [DESKTOP_1440, TABLET, PHONE]) {
  layout(`DocumentTabs with one document at ${viewport.width}`, () => {
    test('a name of 25 characters is whole, and its close button is on screen', async () => {
      expect(NAME).toHaveLength(25)
      const page = await openLone(viewport, NAME)
      expect(await isCut(page)).toBe(false)
      const close = await page.raw.locator('[data-document-tab="close"]').boundingBox()
      expect(close!.x + close!.width).toBeLessThanOrEqual(viewport.width)
    })

    test('a longer name is cut and keyboard focus gives it whole', async () => {
      const page = await openLone(viewport, LONG)
      expect(await isCut(page)).toBe(true)
      await page.raw.keyboard.press('Tab')
      const tip = page.raw.locator('[data-slot="tooltip"]')
      await tip.waitFor()
      expect(await tip.textContent()).toBe(LONG)
    })
  })
}

const longPress = async (page: LayoutPage): Promise<void> => {
  const box = (await page.raw.locator('[role="tab"]').boundingBox())!
  const session = await page.raw.context().newCDPSession(page.raw)
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await page.raw.locator('[data-slot="target-menu"] button').first().waitFor()
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await session.detach()
}

layout('DocumentTabs, a long press on a phone', () => {
  test('a cut name heads the menu, whole and on screen', async () => {
    const page = await openLone(PHONE, LONG)
    await longPress(page)
    const head = page.raw.locator('[data-slot="target-menu"] p')
    expect(await head.textContent()).toBe(LONG)
    const box = (await head.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width)
  })

  test('the menu key measures again: a name cut since it was focused heads the menu', async () => {
    const page = await openLone(DESKTOP_1440, 'Warehouse management flow, second draft')
    await page.raw.keyboard.press('Tab')
    expect(await isCut(page)).toBe(false)
    await page.raw.setViewportSize({ width: PHONE.width, height: PHONE.height })
    await page.settle()
    expect(await isCut(page)).toBe(true)
    await page.raw.keyboard.press('Shift+F10')
    await page.raw.locator('[data-slot="target-menu"] p').waitFor()
  })

  test('a whole name adds no head', async () => {
    const page = await openLone(PHONE, NAME)
    await longPress(page)
    expect(await page.count('[data-slot="target-menu"] p')).toBe(0)
  })
})
