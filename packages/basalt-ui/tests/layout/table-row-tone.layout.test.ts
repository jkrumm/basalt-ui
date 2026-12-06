/**
 * A row tone is a bar at the row's start edge that runs the row's full height (Issue 5133): in the
 * table tier and in the phone card tier, a row whose names wrap onto several lines has a bar as
 * tall as the row, flush with its edge, and a row with no tone has none.
 *
 * Self-contained like `table-row-tone`: the fixture CSS is compiled with the Tailwind CLI into a temp
 * directory, the tier sheet `src/table/table.css` is inlined beside it, and the fixture bundles in
 * memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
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

const FIXTURE_DIR = import.meta.dirname
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const ROOT = '[data-testid="tt-main"] [data-slot="table-root"]'

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'table-row-tone-'))
  const cssOut = join(scratch, 'table-row-tone.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'table-row-tone.css'), '--output', cssOut],
    {
      cwd: REPO_ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  )
  if (css.exitCode !== 0)
    throw new Error(`table-row-tone: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'table-row-tone-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`table-row-tone: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  const tiers = readFileSync(
    join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'),
    'utf8',
  )

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>table-row-tone</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${tiers}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector(`${ROOT} tbody tr`)
  await page.settle()
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  await page.settle()
  return page
}

type Geometry = { rows: number; toned: number; flush: boolean; full: boolean; heights: number[] }

async function read(page: LayoutPage): Promise<Geometry> {
  return page.raw.evaluate((sel) => {
    const rows = [...document.querySelectorAll<HTMLElement>(`${sel} tbody tr`)]
    const bars = rows.flatMap((row) => {
      const bar = row.querySelector<HTMLElement>('[data-slot="table-row-tone"]')
      return bar ? [{ row: row.getBoundingClientRect(), bar: bar.getBoundingClientRect() }] : []
    })
    return {
      rows: rows.length,
      toned: bars.length,
      flush: bars.every(({ row, bar }) => Math.abs(bar.left - row.left) < 0.6),
      full: bars.every(
        ({ row, bar }) =>
          Math.abs(bar.top - row.top) < 0.6 && Math.abs(bar.bottom - row.bottom) < 0.6,
      ),
      heights: bars.map(({ row }) => Math.round(row.height)),
    }
  }, ROOT)
}

layout('row tone bar', () => {
  for (const viewport of [DESKTOP_1440, PHONE]) {
    test(`the bar is as tall as its row and flush with its start edge at ${viewport.width}`, async () => {
      const page = await open(viewport)
      const g = await read(page)
      expect(g.rows).toBe(5)
      expect(g.toned).toBe(4)
      expect(g.flush).toBe(true)
      expect(g.full).toBe(true)
      // the case is exercised: at the table tier a wrapping row is taller than a one-line row
      if (viewport.width > 600)
        expect(Math.max(...g.heights)).toBeGreaterThan(Math.min(...g.heights) + 8)
    })
  }
})
