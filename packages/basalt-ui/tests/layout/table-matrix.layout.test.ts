/**
 * A fixed matrix in real Chrome: the grid look draws every column of a 4 x 14 run of meters after a
 * pinned identity column, under group rows, and scrolls sideways where they do not fit.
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

const FIXTURE_DIR = import.meta.dirname
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide', width: 1800, height: 1200 }

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'table-matrix-'))
  const cssOut = join(scratch, 'table-matrix.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'table-matrix.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`table-matrix: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'table-matrix-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`table-matrix: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  const tiers = readFileSync(
    join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'),
    'utf8',
  )

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>table-matrix</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${tiers}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="tw-matrix"] tbody tr[role="row"]')
  await page.settle()
  return page
}

layout('DataTable fixed matrix', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`${viewport.name} ${viewport.width}: every column is drawn and the name stays pinned`, async () => {
      const page = await open(viewport)
      const read = await page.raw.evaluate(async () => {
        const root = document.querySelector<HTMLElement>(
          '[data-testid="tw-matrix"] [data-slot="table-root"]',
        )!
        const port = root.querySelector<HTMLElement>('[data-slot="table-scroller"]')!
        const heads = [...root.querySelectorAll<HTMLElement>('thead th[data-col]')]
        const row = root.querySelector<HTMLElement>('tbody tr[role="row"]:not([data-group])')!
        const name = row.querySelector<HTMLElement>('[data-identity]')!
        const left = (): number =>
          Math.round(name.getBoundingClientRect().left - port.getBoundingClientRect().left)
        const before = left()
        port.scrollLeft = port.scrollWidth
        port.dispatchEvent(new Event('scroll'))
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done(null))),
        )
        const last = heads.at(-1)!.getBoundingClientRect()
        return {
          widths: heads.map((head) => Math.round(head.getBoundingClientRect().width)),
          meters: row.querySelectorAll('[role="meter"]').length,
          groups: root.querySelectorAll('tbody tr[data-group]').length,
          scrolledBy: Math.round(port.scrollLeft),
          lastEnd: Math.round(last.right - port.getBoundingClientRect().right),
          before,
          after: left(),
        }
      })
      // The identity and the fourteen weeks; the grouped column folds into the group rows.
      expect(read.widths).toHaveLength(15)
      for (const width of read.widths) expect(width).toBeGreaterThan(40)
      expect(read.meters).toBe(14)
      expect(read.groups).toBe(2)
      expect(read.scrolledBy).toBeGreaterThan(50)
      expect(read.lastEnd).toBeLessThanOrEqual(1)
      expect(read.after).toBe(read.before)
    })
  }
})
