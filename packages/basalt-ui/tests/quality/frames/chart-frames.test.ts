/**
 * Chart frame times, SVG and canvas: the frames lane of `scripts/evidence/perf.ts`. Per cell (a chart kind at
 * `n` marks on one renderer) it records `mountMs` (page-side, the fixture's `window.__frames.mount` call to
 * its resolve) and the hover cost: 40 pointermoves across the plot at mid height, each timed from the dispatch
 * to the frame after it. Recorded, never gated: no assertion on a number. A hover that never reached the
 * chart fails its cell, because a fast number from a dead hover is not a result. A cell that does not finish
 * in 120 s is recorded as null.
 *
 * Runs only with BASALT_PERF=1, under the layout bunfig (the root bunfig's happy-dom breaks the harness fetch):
 *   bun --config=./packages/basalt-ui/tests/layout/bunfig.toml test --timeout 600000 packages/basalt-ui/tests/quality/frames/chart-frames.test.ts
 * A plain `bun test` skips it without importing the harness. BASALT_PERF_FRAMES_OUT=<file> also writes the cells as JSON.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from '../../layout/fixture/spec'
import type { LayoutPage } from '../../layout/harness'

const enabled = process.env['BASALT_PERF'] === '1'
const harness = enabled ? await import('../../layout/harness') : null
const ready = harness ? await harness.initLayoutSuite() : false
if (enabled && !ready) throw new Error('chart-frames: the layout suite did not boot')
if (harness) afterAll(harness.closeLayoutSuite, harness.CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'chart-frames-fixture.tsx')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const CELL_BUDGET_MS = 120_000

type Kind = 'dots' | 'bars' | 'line'
type Renderer = 'svg' | 'canvas'
type Cell = { kind: Kind; n: number; renderer: Renderer }
type FrameCell = {
  kind: Kind
  n: number
  renderer: Renderer
  mountMs: number | null
  hoverP50: number | null
  hoverP95: number | null
}
type Sample = { mountMs: number; hoverMs: number[]; reached: boolean }
type FramesWindow = {
  // oxlint-disable-next-line eslint/no-underscore-dangle -- the probe global is named by the lane contract
  __frames: { mount(kind: Kind, n: number, renderer: Renderer): Promise<void> }
}

const NS = [1000, 5000, 50000] as const
const CELLS: Cell[] = NS.flatMap((n) => [
  { kind: 'dots', n, renderer: 'svg' },
  { kind: 'dots', n, renderer: 'canvas' },
  { kind: 'bars', n, renderer: 'svg' },
  { kind: 'bars', n, renderer: 'canvas' },
  { kind: 'line', n, renderer: 'svg' },
])

const cells: FrameCell[] = []
let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

/**
 * Runs in the page: one mount, then the hover sweep. Self-contained (Playwright serialises the function), so
 * it reads only `window` and `document`.
 */
async function measureCell(cell: Cell): Promise<Sample> {
  // oxlint-disable-next-line eslint/no-underscore-dangle -- the probe global is named by the lane contract
  const frames = (window as unknown as FramesWindow).__frames
  const t0 = performance.now()
  await frames.mount(cell.kind, cell.n, cell.renderer)
  const mountMs = performance.now() - t0

  const plot = document.querySelector('#frames-host svg.ts-chart')
  if (plot === null) throw new Error('chart-frames: no svg.ts-chart after mount')
  const box = plot.getBoundingClientRect()
  const y = box.top + box.height / 2
  const x0 = box.left + box.width * 0.1
  const x1 = box.left + box.width * 0.9

  const hoverMs: number[] = []
  let reached = false
  for (let k = 0; k < 40; k++) {
    const x = x0 + ((x1 - x0) * k) / 39
    const start = performance.now()
    const el = document.elementFromPoint(x, y)
    el?.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: x,
        clientY: y,
        bubbles: true,
        composed: true,
        pointerType: 'mouse',
        isPrimary: true,
      }),
    )
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
    await new Promise((resolve) => setTimeout(resolve, 0))
    hoverMs.push(performance.now() - start)
    reached ||= document.querySelector('#frames-host [class^="ts-chart-tooltip"]') !== null
  }
  return { mountMs, hoverMs, reached }
}

/** The median of a sorted-ascending list: the mean of the two middle values when the length is even. */
function median(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!
}

/** Nearest-rank 95th percentile of a sorted-ascending list. */
function p95(sorted: readonly number[]): number {
  return sorted[Math.ceil(0.95 * sorted.length) - 1]!
}

const round = (v: number): number => Math.round(v * 100) / 100

const formatCell = (v: number | null): string => (v === null ? 'null' : String(v))

function table(rows: readonly FrameCell[]): string {
  const cell = formatCell
  return [
    '| Kind | Marks | Renderer | Mount ms | Hover p50 ms | Hover p95 ms |',
    '|-|-|-|-|-|-|',
    ...rows.map(
      (r) =>
        `| ${r.kind} | ${r.n} | ${r.renderer} | ${cell(r.mountMs)} | ${cell(r.hoverP50)} | ${cell(r.hoverP95)} |`,
    ),
  ].join('\n')
}

describe.skipIf(!enabled)('chart frames: SVG and canvas', () => {
  beforeAll(async () => {
    scratch = mkdtempSync(join(tmpdir(), 'chart-frames-'))
    const cssOut = join(scratch, 'chart-frames.generated.css')
    const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
    const css = Bun.spawnSync(
      [cli, '--input', join(import.meta.dirname, 'chart-frames.css'), '--output', cssOut],
      { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
    )
    if (css.exitCode !== 0)
      throw new Error(`chart-frames: tailwind failed:\n${css.stderr.toString()}`)

    const build = await Bun.build({
      entrypoints: [FIXTURE_DIR],
      target: 'browser',
      define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
    })
    if (!build.success)
      throw new Error(`chart-frames: the fixture did not build:\n${build.logs.join('\n')}`)
    const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
    const moduleCss = (
      await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
    ).join('\n')

    documentPath = harness!.serveDocument(
      `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
        `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
        `<title>chart-frames</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
        `<style>${moduleCss}</style></head>` +
        `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
    )
  })

  afterAll(() => {
    if (scratch) rmSync(scratch, { recursive: true, force: true })
    if (cells.length === 0) return
    // oxlint-disable-next-line eslint/no-console -- the markdown table is this lane's stdout
    console.log(table(cells))
    const out = process.env['BASALT_PERF_FRAMES_OUT']
    if (out) writeFileSync(out, JSON.stringify({ cells }, null, 2) + '\n')
  })

  for (const cell of CELLS) {
    test(`${cell.kind} ${cell.n} ${cell.renderer}`, async () => {
      const page: LayoutPage = await harness!.openFixture(
        EMPTY_SPEC,
        harness!.DESKTOP_1440,
        documentPath,
        'reduce',
        'fine',
      )
      const label = `${cell.kind} ${cell.n} ${cell.renderer}`
      let timer: ReturnType<typeof setTimeout> | undefined
      const limit = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), CELL_BUDGET_MS)
      })
      const sample = await Promise.race([page.raw.evaluate(measureCell, cell), limit]).finally(() =>
        clearTimeout(timer),
      )
      if (sample === null) {
        // The page is still inside a synchronous render: abandon it, record the cell as null.
        await page.raw.close().catch(() => {})
        cells.push({ ...cell, mountMs: null, hoverP50: null, hoverP95: null })
        return
      }
      expect(
        sample.reached,
        `${label}: the hover never reached the chart (no ts-chart-tooltip)`,
      ).toBe(true)
      const sorted = sample.hoverMs.toSorted((a, b) => a - b)
      cells.push({
        ...cell,
        mountMs: round(sample.mountMs),
        hoverP50: round(median(sorted)),
        hoverP95: round(p95(sorted)),
      })
    })
  }
})
