/**
 * A drag near the edge of what it sits in scrolls it, in real Chrome on the shipped drag engine: a
 * `SortableList` taller than its scroll area, a `Board` wider than its box, and a list in the page
 * itself. The drag is native (Playwright's mouse starts a real `dragstart`), so the loop that
 * `ui/drag-auto-scroll` runs is the one under test. A pointer in the middle scrolls nothing.
 * A release in the gap between two rows or cards lands on the one above it; outside the list it moves nothing.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide', width: 1800, height: 900 }

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'drag-auto-scroll-'))
  const cssOut = join(scratch, 'drag-auto-scroll.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'drag-auto-scroll.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`drag-auto-scroll: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'drag-auto-scroll-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`drag-auto-scroll: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>drag-auto-scroll</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(mode: 'both' | 'page'): Promise<LayoutPage> {
  const page = await openFixture(
    EMPTY_SPEC,
    WIDE,
    mode === 'page' ? `${documentPath}?mode=page` : documentPath,
    'reduce',
    'fine',
  )
  await page.raw.waitForSelector('[data-sortable="item"]')
  await page.settle()
  return page
}

const scrollOf = (page: LayoutPage, selector: string) =>
  page.raw.locator(selector).evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }))

layout('drag auto-scroll', () => {
  test('a row held at the bottom edge of a scroll area scrolls it; held in the middle it does not', async () => {
    const page = await open('both')
    const frame = '[data-testid="ds-list-frame"] [data-slot="scroll-area"]'
    const box = (await page.raw.locator(frame).boundingBox())!
    const handle = page.raw.locator('[data-id="row-1"] [data-sortable="handle"]')
    const h = (await handle.boundingBox())!
    await page.raw.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.raw.mouse.down()
    try {
      await page.raw.mouse.move(h.x + 20, h.y + 20, { steps: 3 })
      await page.raw.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 })
      await page.raw.waitForTimeout(500)
      expect((await scrollOf(page, frame)).top).toBe(0)
      await page.raw.mouse.move(box.x + box.width / 2, box.y + box.height - 24, { steps: 6 })
      await page.raw.waitForFunction((sel) => document.querySelector(sel)!.scrollTop > 120, frame, {
        timeout: 5000,
      })
      // Back to the top edge: it scrolls back up.
      const at = (await scrollOf(page, frame)).top
      await page.raw.mouse.move(box.x + box.width / 2, box.y + 24, { steps: 6 })
      await page.raw.waitForFunction(
        ([sel, from]) => document.querySelector(sel as string)!.scrollTop < (from as number) - 60,
        [frame, at] as const,
        { timeout: 5000 },
      )
    } finally {
      await page.raw.mouse.up()
    }
  })

  test('a card held at the right edge of a board scrolls it sideways', async () => {
    const page = await open('both')
    const frame = '[data-testid="ds-board-frame"] [data-slot="scroll-area"]'
    expect(await page.raw.locator(frame).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      true,
    )
    const box = (await page.raw.locator(frame).boundingBox())!
    const card = page.raw.locator('[data-column="a"] [data-slot="board-item"]').first()
    await card.scrollIntoViewIfNeeded()
    const c = (await card.boundingBox())!
    await page.raw.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
    await page.raw.mouse.down()
    try {
      await page.raw.mouse.move(c.x + c.width / 2 + 8, c.y + c.height / 2 + 8, { steps: 3 })
      await page.raw.mouse.move(box.x + box.width - 24, box.y + 90, { steps: 8 })
      await page.raw.waitForFunction(
        (sel) => document.querySelector(sel)!.scrollLeft > 150,
        frame,
        { timeout: 5000 },
      )
    } finally {
      await page.raw.mouse.up()
    }
  })

  test('a row held at the bottom of the window scrolls the page', async () => {
    const page = await open('page')
    const h = (await page.raw.locator('[data-id="row-1"] [data-sortable="handle"]').boundingBox())!
    await page.raw.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.raw.mouse.down()
    try {
      await page.raw.mouse.move(h.x + 20, h.y + 20, { steps: 3 })
      await page.raw.mouse.move(300, WIDE.height - 24, { steps: 8 })
      await page.raw.waitForFunction(() => window.scrollY > 150, undefined, { timeout: 5000 })
    } finally {
      await page.raw.mouse.up()
    }
  })

  test('a drop after a long scroll still moves the row', async () => {
    const page = await open('both')
    const frame = '[data-testid="ds-list-frame"] [data-slot="scroll-area"]'
    const box = (await page.raw.locator(frame).boundingBox())!
    const h = (await page.raw.locator('[data-id="row-0"] [data-sortable="handle"]').boundingBox())!
    await page.raw.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.raw.mouse.down()
    await page.raw.mouse.move(h.x + 20, h.y + 20, { steps: 3 })
    await page.raw.mouse.move(box.x + box.width / 2, box.y + box.height - 24, { steps: 8 })
    await page.raw.waitForFunction((sel) => document.querySelector(sel)!.scrollTop > 400, frame, {
      timeout: 8000,
    })
    // Leave the edge band, so the list stops scrolling.
    const x = box.x + box.width / 2
    const middle = box.y + box.height / 2
    await page.raw.mouse.move(x, middle, { steps: 4 })
    await page.settle()
    // Where it stopped is timing, so a fixed point can be the gap between two rows, which is no drop
    // target. Aim into the upper half of the first row below the middle, read after the scroll.
    const aim = await page.raw.evaluate(
      ([sel, from]) => {
        const rows = [...document.querySelectorAll(`${sel} [data-sortable="item"]`)]
        const row = rows.map((el) => el.getBoundingClientRect()).find((r) => r.top >= Number(from))!
        return row.top + row.height / 4
      },
      [frame, middle] as const,
    )
    // The native drag sends a dragover only on a move: the drop line says the engine has the target.
    await page.raw.mouse.move(x, aim)
    await page.raw.mouse.move(x + 1, aim)
    await page.raw.locator('[data-sortable="item"][data-edge="before"]').waitFor()
    await page.raw.mouse.up()
    await page.settle()
    const order = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-sortable="item"]')].map((el) =>
        el.getAttribute('data-id'),
      ),
    )
    expect(order.indexOf('row-0')).toBeGreaterThan(5)
  })
})

layout('drop in the gap between rows', () => {
  test('a row released in the 4 px gap between two rows moves to that place', async () => {
    const page = await open('page')
    const upper = (await page.raw.locator('[data-id="row-4"]').boundingBox())!
    const lower = (await page.raw.locator('[data-id="row-5"]').boundingBox())!
    const h = (await page.raw.locator('[data-id="row-0"] [data-sortable="handle"]').boundingBox())!
    const x = upper.x + upper.width / 2
    const gapY = (upper.y + upper.height + lower.y) / 2
    await page.raw.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.raw.mouse.down()
    try {
      await page.raw.mouse.move(h.x + 20, h.y + 20, { steps: 3 })
      await page.raw.mouse.move(x, gapY, { steps: 8 })
      await page.raw.mouse.move(x + 1, gapY)
      await page.raw
        .locator('[data-sortable="item"][data-id="row-4"][data-edge="after"]')
        .waitFor({ timeout: 5000 })
    } finally {
      await page.raw.mouse.up()
    }
    await page.settle()
    const order = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-sortable="item"]')].map((el) =>
        el.getAttribute('data-id'),
      ),
    )
    expect(order.slice(0, 6)).toEqual(['row-1', 'row-2', 'row-3', 'row-4', 'row-0', 'row-5'])
  })

  test('a row released outside the list moves nothing', async () => {
    const page = await open('page')
    const first = (await page.raw.locator('[data-id="row-0"]').boundingBox())!
    const h = (await page.raw.locator('[data-id="row-5"] [data-sortable="handle"]').boundingBox())!
    await page.raw.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.raw.mouse.down()
    try {
      await page.raw.mouse.move(h.x + 20, h.y + 20, { steps: 3 })
      await page.raw.mouse.move(h.x + 20, first.y - 6, { steps: 8 })
      await page.raw.mouse.move(h.x + 21, first.y - 6)
    } finally {
      await page.raw.mouse.up()
    }
    await page.settle()
    expect(await page.raw.locator('[data-edge]').count()).toBe(0)
    const order = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-sortable="item"]')].map((el) =>
        el.getAttribute('data-id'),
      ),
    )
    expect(order.slice(0, 6)).toEqual(['row-0', 'row-1', 'row-2', 'row-3', 'row-4', 'row-5'])
  })

  test('a card released in the gap between two cards of a column moves to that place', async () => {
    const page = await open('both')
    const column = '[data-column="a"] [data-slot="board-item"]'
    const cards = page.raw.locator(column)
    await cards.nth(0).scrollIntoViewIfNeeded()
    const c0 = (await cards.nth(0).boundingBox())!
    const c1 = (await cards.nth(1).boundingBox())!
    const c2 = (await cards.nth(2).boundingBox())!
    const x = c1.x + c1.width / 2
    const gapY = (c1.y + c1.height + c2.y) / 2
    await page.raw.mouse.move(c0.x + c0.width / 2, c0.y + c0.height / 2)
    await page.raw.mouse.down()
    try {
      await page.raw.mouse.move(c0.x + c0.width / 2 + 8, c0.y + c0.height / 2 + 8, { steps: 3 })
      await page.raw.mouse.move(x, gapY, { steps: 8 })
      await page.raw.mouse.move(x + 1, gapY)
      await page.raw
        .locator('[data-column="a"] [data-slot="board-item"][data-index="1"][data-edge="after"]')
        .waitFor({ timeout: 5000 })
    } finally {
      await page.raw.mouse.up()
    }
    await page.settle()
    expect(await page.raw.locator(column).allInnerTexts()).toEqual(['a 1', 'a 0', 'a 2'])
  })
})
