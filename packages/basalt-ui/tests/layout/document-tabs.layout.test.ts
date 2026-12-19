/**
 * `DocumentTabs` in real Chrome on a phone (390 and 430 px, a touch pointer) with 12 open documents:
 * every control (a tab, the close button, the overflow button) is at least 44 by 44 px, the document
 * never grows wider than the screen however many tabs are open, only the shown tab draws a close
 * button, and the overflow menu lists every tab and brings the chosen one into view. Asserted here
 * because happy-dom has no geometry, no scrolling and no touch.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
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

    test('the overflow menu opens, lists every tab and brings the chosen one into view', async () => {
      const page = await open(viewport)
      await page.raw.getByRole('button', { name: 'More' }).click()
      await page.raw.waitForSelector('[role="menuitemradio"]')
      expect(await page.count('[role="menuitemradio"]')).toBe(12)
      await page.raw.getByRole('menuitemradio', { name: 'changelog.md' }).click()
      await page.settle()
      expect(await page.raw.getByTestId('doc-active').textContent()).toBe('doc-11')
      const inView = await page.raw.evaluate(() => {
        const tab = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find(
          (el) => el.textContent === 'changelog.md',
        )!
        const list = document
          .querySelector<HTMLElement>('[role="tablist"]')!
          .getBoundingClientRect()
        const box = tab.getBoundingClientRect()
        return box.left >= list.left - 1 && box.right <= list.right + 1
      })
      expect(inView).toBe(true)
      expect(await page.raw.evaluate(() => document.documentElement.scrollWidth)).toBe(
        viewport.width,
      )
    })
  })
}
