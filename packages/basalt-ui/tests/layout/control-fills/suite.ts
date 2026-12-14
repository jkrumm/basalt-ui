/**
 * No control fill darker than its card, and no control outside its form (the owner's reports of
 * 2026-11-25 and 2026-11-29, Issues 3296 and 3482): every settings page and every `/kit/forms` page of
 * the built playground, in light and dark, at 1800, at the narrow settings column and on a phone, and
 * every other page of the playground (`playgroundPages`) beside them. The measurements are
 * `geometry.ts`. The kit routes are read from the route folder and the settings panes
 * from their section lists, so a new page is measured with no edit here.
 *
 * Each rule has a seeded offender below that it must fail on a real page. `../control-fills.layout.test.ts` runs the
 * light scheme, `../control-fills-dark.layout.test.ts` the dark one.
 * `apps/playground/dist` is built by `make check` and CI before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { chromium } from 'playwright-core'
import type { Browser, Page } from 'playwright-core'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { readTestBrowser, testBrowserOptions } from '../../support/test-browser'
import { PHONE } from '../harness'
import type { Viewport } from '../harness'
import { playgroundPages } from '../playground-dist'
import { controlFindings } from './geometry'
import type { ControlFinding, ControlReport } from './geometry'

const DESKTOP: Viewport = { name: 'wide desktop', width: 1800, height: 1200 }
/** The settings column at its narrowest beside the inner nav. */
const NARROW: Viewport = { name: 'narrow settings column', width: 1024, height: 900 }
const VIEWPORTS = [DESKTOP, NARROW, PHONE]
type Scheme = 'light' | 'dark'

const APP = resolve(import.meta.dir, '../../../../../apps/playground')
const dist = join(APP, 'dist')

/** The string list a `const SECTIONS = [...] as const` declares in `file`. */
function sections(file: string): string[] {
  const list = /SECTIONS = \[([^\]]+)\] as const/.exec(readFileSync(file, 'utf8'))?.[1]
  if (list === undefined) throw new Error(`control-fills: no SECTIONS list in ${file}`)
  return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]!)
}

/** The form routes, each of which must draw a control. */
function formRoutes(): string[] {
  const kit = readdirSync(join(APP, 'src/routes/kit/forms'))
    .filter((file) => file.endsWith('.tsx') && !file.startsWith('-') && !file.includes('.test.'))
    .map((file) => `/kit/forms/${file.replace(/\.tsx$/, '')}`)
  if (kit.length < 5) throw new Error(`control-fills: read ${kit.length} /kit/forms routes`)
  const ref = sections(resolve(import.meta.dir, '../../../blocks/settings-page/model.ts')).map(
    (id) => `/ref/settings?section=${id}`,
  )
  const settings = sections(join(APP, 'src/routes/settings.tsx')).map(
    (id) => `/settings?section=${id}`,
  )
  // The whole-forms route draws one form per tab.
  const tabs = ['settings', 'steps', 'wizard'].map((id) => `/kit/forms/whole?form=${id}`)
  return [...ref, ...settings, ...kit, ...tabs]
}

let server: ReturnType<typeof Bun.serve> | null = null
let browser: Browser | null = null
const BUILD_BUDGET_MS = 360_000
async function start(): Promise<void> {
  browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
  if (!existsSync(join(dist, 'index.html'))) {
    const build = Bun.spawnSync(['bun', '--filter', '@basalt-ui/playground', 'build'], {
      cwd: resolve(APP, '../..'),
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0)
      throw new Error(`control-fills: the playground did not build:\n${build.stderr.toString()}`)
  }
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname)
      const target = resolve(dist, `.${path}`)
      if (target !== dist && !target.startsWith(dist + sep))
        return new Response('', { status: 404 })
      const asset = Bun.file(target)
      if (path !== '/' && (await asset.exists())) return new Response(asset)
      if (/\.[a-z0-9]+$/i.test(path)) return new Response('', { status: 404 })
      return new Response(Bun.file(join(dist, 'index.html')), {
        headers: { 'content-type': 'text/html' },
      })
    },
  })
}
async function stop(): Promise<void> {
  server?.stop(true)
  await browser?.close()
}

async function withPage<T>(
  viewport: Viewport,
  scheme: Scheme,
  run: (page: Page, open: (path: string, form?: boolean) => Promise<void>) => Promise<T>,
): Promise<T> {
  const context = await browser!.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: scheme,
    reducedMotion: 'reduce',
    hasTouch: viewport === PHONE,
  })
  try {
    const page = await context.newPage()
    return await run(page, async (path, form = true) => {
      await page.goto(server!.url.origin + path)
      // A form route waits for its first control; any other page for its main region and a beat to render.
      if (form) await page.waitForSelector('main :is(input, button, [role="radio"]):visible')
      else await page.waitForSelector('main')
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      // A phone opens on a settings page's section list: wait for the pane the URL names.
      await page.waitForTimeout(150)
    })
  } finally {
    await context.close()
  }
}

const lines = (found: readonly ControlFinding[]): string =>
  found.map((f) => `${f.kind}: ${f.where}: ${f.detail}`).join('\n')

/** One scheme's sweeps and seeded offenders; a test file per scheme, so CI's layout jobs can take them apart. */
export function controlFills(scheme: Scheme): void {
  beforeAll(start, BUILD_BUDGET_MS)
  afterAll(stop, 30_000)

  describe('control fills', () => {
    for (const viewport of VIEWPORTS) {
      test(`${scheme} ${viewport.width}: no control darker than its card, none outside its form`, async () => {
        const found: string[] = []
        await withPage(viewport, scheme, async (page, open) => {
          const forms = formRoutes()
          const rest = playgroundPages().filter((path) => !forms.includes(path))
          for (const path of [...forms, ...rest]) {
            await open(path, forms.includes(path))
            const report: ControlReport = await page.evaluate(controlFindings)
            if (forms.includes(path)) expect(report.controls, path).toBeGreaterThan(0)
            if (report.findings.length > 0) found.push(`${path}\n${lines(report.findings)}`)
          }
        })
        expect(found.join('\n\n')).toBe('')
      }, 360_000)
    }

    test(`${scheme}: a choice card on the canvas color fails`, async () => {
      await withPage(DESKTOP, scheme, async (page, open) => {
        await open('/ref/settings?section=reordering')
        await page.addStyleTag({
          content:
            '[data-slot="choice-card"] { background-color: var(--basalt-canvas) !important; transition: none !important }',
        })
        const report: ControlReport = await page.evaluate(controlFindings)
        const fills = report.findings.filter((f) => f.kind === 'fill')
        expect(fills.length).toBeGreaterThanOrEqual(3)
        expect(fills.every((f) => f.where.includes('choice-card'))).toBe(true)
      })
    })

    // The defect the owner saw: the picked swatch's ring, cut by a box that clips.
    test(`${scheme}: a swatch ring past its form fails`, async () => {
      await withPage(DESKTOP, scheme, async (page, open) => {
        await open('/ref/settings?section=appearance')
        await page.addStyleTag({
          content:
            '[data-slot="field-control"]:has([data-slot="swatch-picker"]) { overflow: hidden }',
        })
        const report: ControlReport = await page.evaluate(controlFindings)
        const outside = report.findings.filter((f) => f.kind === 'outside')
        expect(outside.map((f) => f.detail)).toEqual(['4.0px past field-control'])
      })
    })
  })
}
