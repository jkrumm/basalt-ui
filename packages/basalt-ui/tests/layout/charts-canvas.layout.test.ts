/**
 * The chart on both paths, in real Chrome at 1440 with a fine pointer: the same CartesianChart (300 dots) drawn
 * as SVG and on the canvas, each beside a DataTable joined to its own chart focus. The canvas section paints its
 * dots on a `<canvas>` and keeps its axes, its focus and its tooltip the same as the SVG section; the readout,
 * the tooltip, the linked row focus and the keyboard agree across both; and a scheme or accent switch repaints
 * the canvas dots.
 *
 * The page is self-contained: `fixture/charts-canvas.css` is compiled with the Tailwind CLI into a temp
 * directory, the table tier sheet and the accent sheet are emitted in memory, and
 * `fixture/charts-canvas-fixture.tsx` is bundled in memory (its CSS modules included), all inlined into a
 * document served beside the shared fixture.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { emitAccentsCss } from '../../src/tokens/emit'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const ROW = 40
const ROW_ID = 'p040'

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'charts-canvas-'))
  const cssOut = join(scratch, 'charts-canvas.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'charts-canvas.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`charts-canvas: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'charts-canvas-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`charts-canvas: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')
  const tiers = readFileSync(
    join(REPO_ROOT, 'packages', 'basalt-ui', 'src', 'table', 'table.css'),
    'utf8',
  )
  const accents = emitAccentsCss({ version: 'layout', accents: ['violet'] })

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>charts-canvas</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${tiers}</style><style>${accents}</style><style>${moduleCss}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="path-svg"] svg.ts-chart')
  await page.raw.waitForSelector(
    '[data-testid="path-canvas"] canvas[class*="ts-chart-canvas__scene"]',
  )
  await page.settle()
  return page
}

type Section = 'svg' | 'canvas'
const SECTIONS: readonly Section[] = ['svg', 'canvas']
const sectionOf = (id: Section): string => `[data-testid="path-${id}"]`
const readout = (page: LayoutPage, id: Section): Promise<string> =>
  page.raw.evaluate(
    (sel) => document.querySelector(sel)?.textContent ?? '',
    `${sectionOf(id)} [data-testid="readout"]`,
  )

/** The chart tooltips on screen: laid out, not hidden, and carrying text (a page-side expression). */
const SHOWN_TIPS = `[...document.querySelectorAll('.ts-chart-tooltip')].filter((el) => {
  const s = getComputedStyle(el)
  return el.getClientRects().length > 0 && s.visibility !== 'hidden' && Number(s.opacity) > 0 && (el.textContent ?? '').trim() !== ''
})`

/** Moves the pointer off the chart and waits for its tooltip to clear, so the next section reads its own. */
const leave = async (page: LayoutPage): Promise<void> => {
  await page.raw.mouse.move(1, 1)
  await page.raw.waitForFunction(`${SHOWN_TIPS}.length === 0`)
  await page.settle()
}

/** The text of every chart tooltip on screen. */
const tooltips = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate<string[]>(`${SHOWN_TIPS}.map((el) => el.textContent?.trim() ?? '')`)

/** The centre of the section's plot, scrolled into view, as a point to move the pointer to. */
const plotCentre = (page: LayoutPage, id: Section) =>
  page.raw.evaluate(
    (sel) => {
      const el = document.querySelector(sel)!
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    },
    `${sectionOf(id)} svg.ts-chart`,
  )

/** The pixel at the dot the SVG section draws in the middle of its plot, read from the canvas section's scene canvas. */
const dotPixel = (page: LayoutPage): Promise<number[]> =>
  page.raw.evaluate(() => {
    const svgPlot = document.querySelector('[data-testid="path-svg"] svg.ts-chart')!
    const dots = [...svgPlot.querySelectorAll('circle')].filter(
      (c) => Number(c.getAttribute('r')) > 0,
    )
    const dot = dots[Math.floor(dots.length / 2)]!
    const d = dot.getBoundingClientRect()
    const sr = svgPlot.getBoundingClientRect()
    const canvasPlot = document
      .querySelector('[data-testid="path-canvas"] svg.ts-chart')!
      .getBoundingClientRect()
    const x = canvasPlot.left + (d.left + d.width / 2 - sr.left)
    const y = canvasPlot.top + (d.top + d.height / 2 - sr.top)
    const scene = document.querySelector<HTMLCanvasElement>(
      '[data-testid="path-canvas"] canvas[class*="ts-chart-canvas__scene"]',
    )!
    const cr = scene.getBoundingClientRect()
    const px = Math.round(((x - cr.left) * scene.width) / cr.width)
    const py = Math.round(((y - cr.top) * scene.height) / cr.height)
    const data = scene.getContext('2d')!.getImageData(px - 4, py - 4, 9, 9).data
    let best = [0, 0, 0, 0]
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > best[3]!) best = [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!]
    }
    return best
  })

layout('chart on the SVG and canvas paths', () => {
  test('the canvas section paints its dots on a canvas and its axes stay in SVG', async () => {
    const page = await open()
    const info = await page.raw.evaluate(() =>
      ['svg', 'canvas'].map((id) => {
        const section = document.querySelector(`[data-testid="path-${id}"]`)!
        const scene = section.querySelector<HTMLCanvasElement>(
          'canvas[class*="ts-chart-canvas__scene"]',
        )
        const pixels = scene
          ? scene.getContext('2d')!.getImageData(0, 0, scene.width, scene.height).data
          : null
        let painted = 0
        if (pixels) for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 0) painted++
        return {
          renderer: section.querySelector('[data-renderer]')?.getAttribute('data-renderer') ?? null,
          canvases: section.querySelectorAll('canvas').length,
          painted,
          ticks: [...section.querySelectorAll('svg text')]
            .map((t) => t.textContent?.trim() ?? '')
            .filter(Boolean),
        }
      }),
    )
    const [svg, canvas] = info as [(typeof info)[0], (typeof info)[0]]
    expect(svg.renderer).toBe('svg')
    expect(svg.canvases).toBe(0)
    expect(canvas.renderer).toBe('canvas')
    expect(
      canvas.painted,
      'canvas section: non-transparent pixels on the scene canvas',
    ).toBeGreaterThan(0)
    expect(svg.ticks.length, 'svg axes drawn').toBeGreaterThan(0)
    expect(canvas.ticks).toEqual(svg.ticks)
  })

  test('hovering the same point of the plot reads the same datum and tooltip on both paths', async () => {
    const page = await open()
    const seen: { readout: string; tooltips: string[] }[] = []
    for (const id of SECTIONS) {
      const at = await plotCentre(page, id)
      await page.raw.mouse.move(at.x - 8, at.y)
      await page.raw.mouse.move(at.x, at.y)
      await page.raw.waitForFunction(`${SHOWN_TIPS}.length > 0`)
      await page.settle()
      seen.push({ readout: await readout(page, id), tooltips: await tooltips(page) })
      await leave(page)
    }
    const [svg, canvas] = seen as [(typeof seen)[0], (typeof seen)[0]]
    expect(svg.readout).not.toBe('none')
    expect(svg.tooltips.length, 'a tooltip on the svg path').toBe(1)
    expect(canvas.readout).toBe(svg.readout)
    expect(canvas.tooltips).toEqual(svg.tooltips)
  })

  test('hovering a table row focuses the same dot at the same place in both charts', async () => {
    const page = await open()
    const marks: { dx: number; dy: number; readout: string }[] = []
    for (const id of SECTIONS) {
      const row = await page.raw.evaluate(
        ([sel, n]) => {
          const el = document.querySelectorAll(sel as string)[n as number]!
          el.scrollIntoView({ block: 'center', behavior: 'instant' })
          const r = el.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        },
        [`${sectionOf(id)} tbody tr`, ROW],
      )
      await page.raw.mouse.move(row.x, row.y)
      await page.settle()
      const focused = await page.raw.evaluate(
        ([sel, dotSel]) => {
          const plot = document.querySelector(sel as string)!
          const dot = document.querySelector(dotSel as string)
          if (dot === null) return null
          const p = plot.getBoundingClientRect()
          const d = dot.getBoundingClientRect()
          return {
            dx: d.left + d.width / 2 - (p.left + p.width / 2),
            dy: d.top + d.height / 2 - (p.top + p.height / 2),
          }
        },
        [`${sectionOf(id)} svg.ts-chart`, `${sectionOf(id)} circle[data-ts-key^="v:focused"]`],
      )
      expect(focused, `${id}: a focused dot in the chart`).not.toBeNull()
      marks.push({ ...focused!, readout: await readout(page, id) })
    }
    const [svg, canvas] = marks as [(typeof marks)[0], (typeof marks)[0]]
    expect(svg.readout).toBe(ROW_ID)
    expect(canvas.readout).toBe(ROW_ID)
    expect(Math.abs(canvas.dx - svg.dx)).toBeLessThanOrEqual(1)
    expect(Math.abs(canvas.dy - svg.dy)).toBeLessThanOrEqual(1)
  })

  test('Tab onto the chart and two ArrowRight presses read the same datum on both paths', async () => {
    const page = await open()
    const readouts: string[] = []
    for (const id of SECTIONS) {
      await page.raw.focus(`${sectionOf(id)} [data-chart-focus][tabindex="0"]`)
      await page.raw.keyboard.press('ArrowRight')
      await page.raw.keyboard.press('ArrowRight')
      await page.settle()
      readouts.push(await readout(page, id))
    }
    const [svg, canvas] = readouts as [string, string]
    expect(svg).not.toBe('none')
    expect(canvas).toBe(svg)
  })

  test('a scheme switch and an accent switch repaint the canvas dots', async () => {
    const page = await open()
    const set = async (fn: () => void) => {
      await page.raw.evaluate(fn)
      await page.settle()
    }
    await set(() =>
      (window as unknown as { basaltFixture: { reset: () => void } }).basaltFixture.reset(),
    )
    const light = await dotPixel(page)
    expect(light[3], 'a dot pixel under the light scheme').toBeGreaterThan(0)

    await set(() =>
      (
        window as unknown as { basaltFixture: { scheme: (v: string) => void } }
      ).basaltFixture.scheme('dark'),
    )
    const dark = await dotPixel(page)
    expect(dark, 'dark scheme repaints the dot').not.toEqual(light)

    await set(() =>
      (window as unknown as { basaltFixture: { reset: () => void } }).basaltFixture.reset(),
    )
    expect(await dotPixel(page), 'back to light restores the dot').toEqual(light)

    await set(() =>
      (
        window as unknown as { basaltFixture: { accent: (a: string) => void } }
      ).basaltFixture.accent('violet'),
    )
    const violet = await dotPixel(page)
    expect(violet, 'the violet accent repaints the dot').not.toEqual(light)
  })
})
