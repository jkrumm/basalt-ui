/**
 * The `status` of all rows of a `RowList` starts at one x, whatever the width of the figure beside it.
 * Reuses the `lists-focus-gap` stylesheet.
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
  scratch = mkdtempSync(join(tmpdir(), 'row-list-status-'))
  const cssOut = join(scratch, 'row-list-status.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'lists-focus-gap.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`row-list-status: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'row-list-status-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`row-list-status: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>row-list-status</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${moduleCss}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="targets"] [data-slot="row-list-row"]')
  await page.settle()
  return page
}

/** The left edge of every status and the right edge of every row's figure in one list. */
const edges = (page: LayoutPage, list: string) =>
  page.raw.evaluate((id) => {
    const rows = [...document.querySelectorAll(`[data-testid="${id}"] [data-slot="row-list-row"]`)]
    const box = (row: Element, selector: string) =>
      row.querySelector(selector)?.getBoundingClientRect()
    return {
      status: rows.flatMap((row) => box(row, '[data-slot="status"]')?.left ?? []),
      figure: rows.flatMap(
        (row) =>
          box(row, '[data-slot="row-list-value"], [data-slot="row-list-value-detail"]')?.right ??
          [],
      ),
      height: rows.map((row) => row.getBoundingClientRect().height),
    }
  }, list)

const spread = (values: readonly number[]): number => Math.max(...values) - Math.min(...values)

const WIDE: Viewport = { name: 'wide', width: 1800, height: 1000 }

layout('a row list draws its status column at one x', () => {
  for (const [viewport, scheme] of [
    [PHONE, 'light'],
    [PHONE, 'dark'],
    [WIDE, 'light'],
    [WIDE, 'dark'],
  ] as const) {
    for (const [list, statuses] of [
      ['plain', 2],
      ['targets', 3],
    ] as const) {
      test(`${list} rows at ${viewport.width}, ${scheme}`, async () => {
        const page = await open(viewport)
        await page.raw.evaluate(
          (theme) => document.documentElement.setAttribute('data-theme', theme),
          scheme,
        )
        await page.settle()
        const { status, figure, height } = await edges(page, list)
        expect(status).toHaveLength(statuses)
        expect(figure.length).toBeGreaterThan(1)
        expect(height.length).toBeGreaterThan(1)
        expect(spread(status)).toBeLessThan(0.5)
        expect(spread(figure)).toBeLessThan(0.5)
        expect(spread(height)).toBeLessThan(0.5)
      })
    }
  }
})
