/**
 * Expression cycle 10 (`v3-expr-10-kit-fixes` 6): a `DataPanel` body sized by rows shows whole
 * rows (no row is cut through its text by the box), and a phone card keeps the values it has a
 * place for: the title, the subtitle and six meta values, with the rest in the row's detail.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  PHONE,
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

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'panel-rows-'))
  const cssOut = join(scratch, 'panel-rows.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'panel-rows.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`lists-focus: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'panel-rows-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`lists-focus: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')
  const tiers = readFileSync(
    join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'),
    'utf8',
  )

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>lists-focus</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${tiers}</style><style>${moduleCss}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="pr-panel"] tbody tr')
  await page.settle()
  return page
}

type Geometry = { box: { top: number; bottom: number }; rows: { top: number; bottom: number }[] }

const geometry = (page: LayoutPage): Promise<Geometry> =>
  page.raw.evaluate(() => {
    const box = document.querySelector('[data-testid="pr-panel"] [data-slot="data-panel-rows"]')!
    const b = box.getBoundingClientRect()
    return {
      box: { top: b.top, bottom: b.bottom },
      rows: [...box.querySelectorAll('tbody [data-slot="table-row"]')].map((row) => {
        const r = row.getBoundingClientRect()
        return { top: r.top, bottom: r.bottom }
      }),
    }
  })

/** No row crosses the box's bottom edge: each is inside it or wholly below it. */
const cut = (g: Geometry): number =>
  g.rows.filter((r) => r.top < g.box.bottom - 0.5 && r.bottom > g.box.bottom + 0.5).length

const DESKTOP: Viewport = { name: 'desktop', width: 1280, height: 1600 }

layout('a DataPanel sized by rows shows whole rows', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    test(`no row is cut by the body at ${viewport.name} ${viewport.width}`, async () => {
      const page = await open(viewport)
      const g = await geometry(page)
      const shown = g.rows.filter((r) => r.bottom <= g.box.bottom + 0.5)
      expect(shown.length).toBeGreaterThan(0)
      expect(cut(g)).toBe(0)
      // The box ends where the last whole row does.
      expect(g.box.bottom - Math.max(...shown.map((r) => r.bottom))).toBeLessThan(1)
    })
  }

  test('a phone row keeps a title and two meta values and leaves the rest to its detail', async () => {
    const page = await open(PHONE)
    const cells = await page.raw.evaluate(() => {
      const row = document.querySelector('[data-testid="pr-panel"] tbody tr')!
      return [...row.querySelectorAll('[data-slot="table-cell"]')].map(
        (cell) => getComputedStyle(cell).display !== 'none',
      )
    })
    expect(cells.length).toBe(9)
    expect(cells.filter(Boolean).length).toBe(3)
  })

  test('the desktop table still draws every column', async () => {
    const page = await open(DESKTOP)
    const cells = await page.raw.evaluate(() => {
      const row = document.querySelector('[data-testid="pr-panel"] tbody tr')!
      return [...row.querySelectorAll('[data-slot="table-cell"]')].map(
        (cell) => getComputedStyle(cell).display !== 'none',
      )
    })
    expect(cells.every(Boolean)).toBe(true)
  })
})

layout('a DataPanel with bodyInset="none"', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    for (const kind of ['cards', 'columns', 'empty'] as const) {
      test(`a ${kind} table meets the inset's edges and keeps its text under the title at ${viewport.name} ${viewport.width}`, async () => {
        const page = await open(viewport)
        const g = await page.raw.evaluate((id) => {
          const panel = document.querySelector(`[data-testid="pr-flush-${id}"]`)!
          const inset = panel.querySelector('[data-slot="inset"]')!.getBoundingClientRect()
          const scroller = panel
            .querySelector('[data-slot="table-scroller"]')!
            .getBoundingClientRect()
          /** Where the first drawn text of a node starts and ends. */
          const ink = (node: Element): { left: number; right: number } => {
            const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
            let text = walker.nextNode()
            while (text !== null && text.textContent?.trim() === '') text = walker.nextNode()
            const range = document.createRange()
            range.selectNodeContents(text!)
            return range.getBoundingClientRect()
          }
          const title = ink(panel.querySelector('h3')!).left
          const first = panel.querySelector('tbody [data-slot="table-cell"]')!
          const head = panel.querySelector('[data-slot="table-head"]')!
          // a phone card list hides the whole head in a 1 px box
          const pager = panel.querySelector('[data-slot="table-pager-size-label"]')
          const headShown =
            panel.querySelector('[data-slot="table-header"]')!.getBoundingClientRect().width > 1
          return {
            title,
            inset: { left: inset.left, right: inset.right },
            scroller: { left: scroller.left, right: scroller.right },
            // the empty message is centred, so only its table's head has a text edge
            cell: id === 'empty' ? undefined : ink(first).left,
            head: headShown ? ink(head).left : undefined,
            // a narrow pager drops its size label and keeps only its buttons
            pager:
              pager !== null && pager.getBoundingClientRect().width > 0
                ? ink(pager).left
                : undefined,
          }
        }, kind)
        expect(Math.abs(g.scroller.left - g.inset.left)).toBeLessThan(1)
        expect(Math.abs(g.scroller.right - g.inset.right)).toBeLessThan(1)
        if (g.cell !== undefined) expect(Math.abs(g.cell - g.title)).toBeLessThan(1.5)
        if (g.head !== undefined) expect(Math.abs(g.head - g.title)).toBeLessThan(1.5)
        if (g.pager !== undefined) expect(Math.abs(g.pager - g.title)).toBeLessThan(1.5)
      })
    }
  }
})

layout('a DataPanel chart over a bare table body', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    test(`the panel body is exactly the chart plus the table's rows at ${viewport.name} ${viewport.width}`, async () => {
      const page = await open(viewport)
      const g = await page.raw.evaluate(() => {
        const panel = document.querySelector('[data-testid="pr-chart-panel"]')!
        const chart = panel.querySelector('[data-testid="pr-chart"]')!.getBoundingClientRect()
        const box = panel.querySelector('[data-slot="data-panel-rows"]')!.getBoundingClientRect()
        const rows = [...panel.querySelectorAll('tbody [data-slot="table-row"]')].map(
          (row) => row.getBoundingClientRect().bottom,
        )
        const footer = panel.querySelector<HTMLElement>('[data-slot="data-panel-footer"]')!
        return {
          chart: { top: chart.top, bottom: chart.bottom, height: chart.height },
          box: { top: box.top, bottom: box.bottom },
          lastRow: Math.max(...rows),
          rowCount: rows.length,
          footerDelay: footer.style.animationDelay,
        }
      })
      expect(g.chart.height).toBe(72)
      // The table starts under the chart with no band between them, and ends at its last row.
      expect(Math.abs(g.box.top - g.chart.bottom)).toBeLessThan(1)
      expect(g.rowCount).toBe(3)
      expect(Math.abs(g.box.bottom - g.lastRow)).toBeLessThan(1)
      expect(g.footerDelay).toBe('600ms')
    })
  }
})
