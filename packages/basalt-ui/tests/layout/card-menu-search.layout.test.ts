/**
 * A card menu's searchable submenu in real Chrome (Issue 8739), where focus is real: the arrow key
 * opens it onto the field, typing filters, the arrows and Enter pick a match, a left arrow and
 * Escape leave, and the popup, or the sheet on a phone, holds one size while the matches change.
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
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let html = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'card-menu-search-'))
  const cssOut = join(scratch, 'card-menu-search.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'card-menu-search.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`card-menu-search: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'card-menu-search-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`card-menu-search: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()

  html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>card-menu-search</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const FIELD = 'input[aria-label="Search"]'
const ROWS = '[role="menuitemcheckbox"], [role="menuitem"]:not([data-slot="menu-sub"])'

/** What holds the focus, by its label or text. */
const focused = (page: LayoutPage): Promise<string> =>
  page.raw.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('aria-label') ?? el?.textContent ?? ''
  }) as Promise<string>

/** The submenu's row names, and the box of its popup. */
const submenu = (page: LayoutPage) =>
  page.raw.evaluate(
    ([field, rows]) => {
      const popup = document.querySelector(field!)!.closest('[data-slot="menu-content"]')!
      const box = popup.getBoundingClientRect()
      return {
        rows: [...popup.querySelectorAll(rows!)].map((el) => el.textContent ?? ''),
        width: Math.round(box.width),
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        window: { width: window.innerWidth, height: window.innerHeight },
      }
    },
    [FIELD, ROWS],
  )

const ran = (page: LayoutPage) =>
  page.raw.evaluate(() => document.body.dataset['ran'] ?? '') as Promise<string>

async function openByKeyboard(page: LayoutPage): Promise<void> {
  // The actions take no clicks until the pointer is on the card, so the pointer arrives first, as a person's does.
  await page.raw.hover('[data-slot="kanban-card"]')
  await page.raw.click('[data-slot="kanban-menu"]')
  await page.raw.waitForSelector('[data-slot="menu-sub"]')
  await page.settle()
  await page.raw.keyboard.press('ArrowDown')
  for (let i = 0; i < 3 && !(await focused(page)).startsWith('Tags'); i++)
    await page.raw.keyboard.press('ArrowDown')
  await page.raw.keyboard.press('ArrowRight')
  await page.raw.waitForSelector(FIELD)
  await page.settle()
}

layout('card menu searchable submenu', () => {
  test('the arrow key lands on the field; typing filters; the arrows and Enter pick', async () => {
    const page = await openDocument(html, DESKTOP_1440, { pointer: 'fine' })
    await openByKeyboard(page)
    expect(await focused(page)).toBe('Search')
    const all = await submenu(page)
    expect(all.rows).toHaveLength(30)
    expect(all.bottom).toBeLessThanOrEqual(all.window.height)

    await page.raw.keyboard.type('tag 2')
    await page.settle()
    const some = await submenu(page)
    expect(some.rows[0]).toBe('Tag 2')
    expect(some.width).toBe(all.width)
    await page.raw.keyboard.press('ArrowDown')
    expect(await focused(page)).toBe('Search')
    await page.raw.keyboard.press('Enter')
    await page.settle()
    expect(await ran(page)).toBe('Tag 20')
    expect(await page.raw.locator(FIELD).count()).toBe(0)
  })

  test('a new text is created; a left arrow goes back and Escape closes', async () => {
    const page = await openDocument(html, DESKTOP_1440, { pointer: 'fine' })
    await openByKeyboard(page)
    await page.raw.keyboard.press('ArrowLeft')
    await page.settle()
    expect(await page.raw.locator(FIELD).count()).toBe(0)
    expect(await focused(page)).toStartWith('Tags')
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.waitForSelector(FIELD)
    await page.settle()
    await page.raw.keyboard.type('Garden')
    await page.settle()
    expect((await submenu(page)).rows).toEqual(['Create "Garden"'])
    await page.raw.keyboard.press('Enter')
    await page.settle()
    expect(await ran(page)).toBe('new:Garden')

    await openByKeyboard(page)
    await page.raw.keyboard.press('Escape')
    await page.settle()
    expect(await page.raw.locator(FIELD).count()).toBe(0)
  })

  test('phone: a sheet that keeps its height and leaves the keyboard down until a tap', async () => {
    const page = await openDocument(html, PHONE, { pointer: 'coarse' })
    await page.raw.tap('[data-slot="kanban-menu"]')
    await page.raw.waitForSelector('[data-slot="menu-sub"]')
    await page.settle()
    await page.raw.tap('[data-slot="menu-sub"]')
    await page.raw.waitForSelector(FIELD)
    await page.settle()
    expect(await focused(page)).not.toBe('Search')
    const all = await submenu(page)
    // A submenu's sheet stands on the window, not on the panel of the sheet it opened from.
    expect(all.bottom).toBeLessThanOrEqual(all.window.height)
    await page.raw.tap(FIELD)
    await page.raw.keyboard.type('tag 30')
    await page.settle()
    const one = await submenu(page)
    expect(one.rows[0]).toBe('Tag 30')
    expect(Math.abs(one.top - all.top)).toBeLessThanOrEqual(1)
    expect(one.right).toBeLessThanOrEqual(one.window.width)
    await page.raw.tap('[role="menuitemcheckbox"]')
    await page.settle()
    expect(await ran(page)).toBe('Tag 30')
  })
})
