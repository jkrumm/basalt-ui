/**
 * The small marks in real Chrome (Issue 3614, docs/v3/issues/reach/reach-marks.json): the
 * small-marks section of the playground's `/charts` (`demo/charts/small-marks.tsx`). At 1800 each mark draws once in a table cell and once in a stat
 * tile, light and dark, with a name; the arrow keys walk a tracker and its readout follows, in the
 * tile and in the cell; axe finds nothing serious; at 390 nothing overflows. `MARKS_FRAMES=<dir>`
 * writes the frames.
 *
 * Self-contained like `kit-projects`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { linguiPlugin } from '../../../../apps/playground/scripts/lingui-bun'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  closeLayoutSuite,
  expectNoHorizontalOverflow,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const DESKTOP: Viewport = { name: 'shot 1800', width: 1800, height: 1500 }
const FRAMES_DIR = process.env['MARKS_FRAMES']

let documentPath = ''
let axeSource = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'kit-marks-'))
  const cssOut = join(scratch, 'kit-marks.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(import.meta.dirname, 'kit-marks.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`kit-marks: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(import.meta.dirname, 'kit-marks-fixture.jsx')],
    target: 'browser',
    plugins: [linguiPlugin],
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`kit-marks: the fixture did not build:\n${build.logs.join('\n')}`)
  const client = await build.outputs[0]!.text()
  const tiers = readFileSync(
    join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'),
    'utf8',
  )
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>kit-marks</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${tiers}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(client)}</script></body></html>`,
  )
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport, scheme: 'light' | 'dark' = 'light'): Promise<LayoutPage> {
  const page = await openFixture(
    EMPTY_SPEC,
    viewport,
    documentPath,
    'reduce',
    viewport.width <= 390 ? 'coarse' : 'fine',
  )
  await page.raw.waitForSelector('[data-shot="marks-campaigns"] tbody tr')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await page.raw.waitForTimeout(300)
  }
  await page.settle()
  return page
}

const frame = async (page: LayoutPage, name: string): Promise<void> => {
  if (FRAMES_DIR === undefined) return
  await page.raw.screenshot({ path: `${FRAMES_DIR}/${name}.png`, fullPage: true })
}

/** The marks of one place: how many of each kind draw with a box, and the names that are empty. */
const marksIn = (page: LayoutPage, scope: string): Promise<Record<string, number>> =>
  page.raw.evaluate((root) => {
    const count: Record<string, number> = {}
    const add = (kind: string): void => {
      count[kind] = (count[kind] ?? 0) + 1
    }
    for (const area of document.querySelectorAll(root)) {
      for (const el of area.querySelectorAll<HTMLElement>(
        '[data-slot="mini-bars"],[data-slot="sparkline"],[data-slot="meter"],[data-slot="ring"]',
      )) {
        const box = el.getBoundingClientRect()
        if (box.width < 12 || box.height < 4) continue
        if ((el.getAttribute('aria-label') ?? '') === '') add('unnamed')
        const slot = el.dataset['slot']!
        if (slot === 'mini-bars') add(el.querySelector('[data-form]')!.getAttribute('data-form')!)
        else if (slot === 'meter') {
          if (el.dataset['form'] !== undefined) add(el.dataset['form'])
          else if (el.querySelector('[data-meter-target]') !== null) add('bullet')
        } else if (slot === 'sparkline') {
          if (
            el.querySelector('[data-slot="spark-compare"]') !== null &&
            el.querySelector('[data-slot="spark-threshold"]') !== null &&
            el.querySelector('[data-slot="spark-breach"]') !== null
          )
            add('threshold')
        } else add(slot)
      }
    }
    return count
  }, scope)

const KINDS = ['capsules', 'bullet', 'ticks', 'segments', 'parts', 'bars', 'threshold'] as const

layout('the small marks at 1800', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`each mark draws in a table cell and in a stat tile, ${scheme}`, async () => {
      const page = await open(DESKTOP, scheme)
      await frame(page, `marks-${scheme}`)
      const tiles = await marksIn(page, '[data-slot="stat-card"]')
      const cells = await marksIn(page, '[data-slot="table-root"] tbody')
      for (const kind of KINDS) {
        expect(tiles[kind] ?? 0, `${kind} in a tile`).toBeGreaterThan(0)
        expect(cells[kind] ?? 0, `${kind} in a cell`).toBeGreaterThan(0)
      }
      expect(tiles['unnamed'] ?? 0).toBe(0)
      expect(cells['unnamed'] ?? 0).toBe(0)
      // mini bars with a delta: the change sits beside the cell's bars and in the tile's head row
      const deltas = await page.raw.evaluate(() => ({
        cell: document.querySelectorAll(
          '[data-shot="marks-campaigns"] [data-slot="table-spark-reading"]',
        ).length,
        text: document.querySelector('[data-shot="marks-campaigns"] tbody')?.textContent ?? '',
      }))
      expect(deltas.cell).toBe(4)
      expect(deltas.text).toContain('+5%')
      expectNoHorizontalOverflow(await page.horizontalOverflow(), 'kit-marks', DESKTOP)
    })

    test(`axe finds nothing serious or critical, ${scheme}`, async () => {
      const page = await open(DESKTOP, scheme)
      await page.raw.evaluate(axeSource)
      const violations = await page.raw.evaluate(async () => {
        const axe = (
          window as unknown as {
            axe: { run: () => Promise<{ violations: { id: string; impact: string }[] }> }
          }
        ).axe
        const result = await axe.run()
        return result.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => v.id)
      })
      expect(violations).toEqual([])
    })
  }

  test('arrow keys walk a tracker row in a tile and its readout line follows', async () => {
    const page = await open(DESKTOP)
    const tile = '[data-slot="stat-card"]:has([data-form="capsules"])'
    const textOf = (selector: string): Promise<string> =>
      page.raw.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', selector)
    const reading = (): Promise<string> => textOf(`${tile} [data-slot="chart-readout"]`)
    expect(await textOf(tile)).toContain('16 of 20')
    await page.raw.focus(`${tile} [data-slot="mini-bars"]`)
    await page.raw.keyboard.press('End')
    await page.settle()
    expect(await reading()).toContain('Failed')
    expect(await reading()).toContain('13:30')
    await page.raw.keyboard.press('Home')
    await page.settle()
    expect(await reading()).toContain('Succeeded')
    expect(await reading()).toContain('18:30')
    await page.raw.keyboard.press('ArrowRight')
    await page.settle()
    expect(await reading()).toContain('19:30')
    // The figure is the answer and stays while the strip is walked.
    expect(await textOf(tile)).toContain('16 of 20')
    const dimmed = await page.raw.evaluate((root) => {
      const items = [...document.querySelectorAll<HTMLElement>(`${root} [data-index]`)]
      return items.filter((item) => Number(getComputedStyle(item).opacity) < 1).length
    }, tile)
    expect(dimmed).toBe(19)
    await frame(page, 'marks-walked')
  })

  test('arrow keys walk a tracker in a table row and the figure beside it follows', async () => {
    const page = await open(DESKTOP)
    const cell = '[data-shot="marks-jobs"] tbody tr:first-child'
    const figure = (): Promise<string> =>
      page.raw.evaluate(
        (root) =>
          document.querySelector(`${root} [data-slot="table-spark-reading"]`)?.textContent ?? '',
        cell,
      )
    await page.raw.focus(`${cell} [data-slot="mini-bars"]`)
    await page.raw.keyboard.press('Home')
    await page.settle()
    expect(await figure()).toBe('Succeeded · 18:30')
    await page.raw.keyboard.press('End')
    await page.settle()
    expect(await figure()).toBe('Failed · 13:30')
    await page.raw.keyboard.press('ArrowLeft')
    await page.settle()
    expect(await figure()).toBe('Failed · 12:30')
    // the row kept the focus: the arrows stayed the strip's
    expect(
      await page.raw.evaluate(() => document.activeElement?.getAttribute('data-slot') ?? ''),
    ).toBe('mini-bars')
    await frame(page, 'marks-walked-cell')
  })
})

layout('the small marks at 390', () => {
  test('nothing overflows', async () => {
    const page = await open(PHONE)
    await frame(page, 'marks-phone')
    expectNoHorizontalOverflow(await page.horizontalOverflow(), 'kit-marks', PHONE)
  })
})
