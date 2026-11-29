/**
 * The cursor sweep (Issue 3483): the cursor law of `src/css/cursor.css` over every tour page and every kit page of the
 * built playground, in real Chrome. A pointer means "a click here changes something now", so
 *
 * - an element that shows a pointer sits in an activatable element that is not the selection already made (the selected
 *   tab, a checked radio, the current page, the pressed item of a single-choice segmented control), and a label that
 *   shows one names a checkbox, a radio or a file input, never a text field;
 * - an element with a click handler shows a pointer, `not-allowed` or a text, drag or resize cursor.
 *
 * `spacing-guard/`-style: the measuring function is `cursor-sweep/findings.ts`, serialized into the page. The tour pages
 * are the nav's `tour` section, the kit pages are the files of `routes/kit`, so a new page is swept with no edit here.
 * Each rule has a seeded offender below that it must fail, and a clean twin it must pass.
 * `apps/playground/dist` is built by `make check` and CI before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { chromium } from 'playwright-core'
import type { Browser } from 'playwright-core'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { readTestBrowser, testBrowserOptions } from '../support/test-browser'
import { PHONE } from './harness'
import type { Viewport } from './harness'
import { cursorFindings } from './cursor-sweep/findings'
import type { CursorFinding } from './cursor-sweep/findings'

const DESKTOP: Viewport = { name: 'desktop', width: 1440, height: 900 }
const APP = resolve(import.meta.dir, '../../../../apps/playground')
const dist = join(APP, 'dist')
const LAW = readFileSync(resolve(import.meta.dir, '../../src/css/cursor.css'), 'utf8')

/** The tour's routes: each `to` of the nav model's tour section, a `$id` filled from its `params`. */
function tourRoutes(): string[] {
  const source = readFileSync(join(APP, 'src/demo/nav-model.tsx'), 'utf8')
  const tour = source.slice(source.indexOf("id: 'tour'"), source.indexOf("id: 'reference'"))
  const routes = [...tour.matchAll(/to: '([^']+)'(?:, params: \{ (\w+): '([^']+)' \})?/g)].map(
    (m) => (m[2] === undefined ? m[1]! : m[1]!.replace(`$${m[2]}`, m[3]!)),
  )
  if (routes.length < 10)
    throw new Error(`cursor-sweep: read ${routes.length} tour routes from nav-model.tsx`)
  return routes
}

/** The kit's routes: every route file of `routes/kit` that is a page (no `-` private file, no `$param` route). */
function kitRoutes(): string[] {
  const root = join(APP, 'src/routes/kit')
  const routes = (readdirSync(root, { recursive: true, encoding: 'utf8' }) as string[])
    .filter(
      (f) => f.endsWith('.tsx') && !f.split(sep).some((s) => s.startsWith('-') || s.includes('$')),
    )
    .map(
      (f) =>
        '/kit/' +
        f
          .replace(/\.tsx$/, '')
          .split(sep)
          .join('/'),
    )
  if (routes.length < 15) throw new Error(`cursor-sweep: read ${routes.length} kit routes`)
  return routes
}

const PAGES = [...new Set([...tourRoutes(), ...kitRoutes()])].sort()

let server: ReturnType<typeof Bun.serve> | null = null
let browser: Browser | null = null
const BUILD_BUDGET_MS = 360_000
beforeAll(async () => {
  browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
  if (!existsSync(join(dist, 'index.html'))) {
    const build = Bun.spawnSync(['bun', '--filter', '@basalt-ui/playground', 'build'], {
      cwd: resolve(APP, '../..'),
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0)
      throw new Error(`cursor-sweep: the playground did not build:\n${build.stderr.toString()}`)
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
}, BUILD_BUDGET_MS)
afterAll(async () => {
  server?.stop(true)
  await browser?.close()
}, 30_000)

const lines = (found: readonly CursorFinding[]): string =>
  found.map((f) => `${f.kind}: ${f.where}: ${f.detail}`).join('\n')

async function sweep(
  viewport: Viewport,
  target: { url: string } | { html: string; clickable?: string },
): Promise<CursorFinding[]> {
  const context = await browser!.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    if ('url' in target) await page.goto(target.url)
    else {
      await page.setContent(target.html)
      // A seeded page has no React: the click handler is stood in as React's props bag on the element.
      if (target.clickable !== undefined)
        await page.evaluate((sel) => {
          for (const el of document.querySelectorAll(sel))
            Object.assign(el, { __reactProps$seed: { onClick: () => undefined } })
        }, target.clickable)
    }
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          let timer = setTimeout(finish, 300)
          const ceiling = setTimeout(finish, 4000)
          const observer = new MutationObserver(() => {
            clearTimeout(timer)
            timer = setTimeout(finish, 300)
          })
          function finish(): void {
            observer.disconnect()
            clearTimeout(timer)
            clearTimeout(ceiling)
            requestAnimationFrame(() => requestAnimationFrame(() => done()))
          }
          observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
          })
        }),
    )
    return await page.evaluate(cursorFindings)
  } finally {
    await context.close()
  }
}

describe('the cursor sweep over the tour and kit pages', () => {
  const CONFIGS: readonly Viewport[] = [DESKTOP, { ...PHONE, name: 'narrow window' }]
  for (const viewport of CONFIGS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      for (const route of PAGES) {
        test(`${route}: no cursor finding`, async () => {
          const found = await sweep(viewport, { url: new URL(route, server!.url).href })
          expect(found.length, lines(found)).toBe(0)
        })
      }
    })
  }
})

const doc = (body: string, style = ''): string =>
  `<!doctype html><html><head><style>${LAW}${style}</style></head><body>${body}</body></html>`

const offend = (body: string, style = '', clickable?: string): Promise<CursorFinding[]> =>
  sweep(DESKTOP, { html: doc(body, style), ...(clickable !== undefined && { clickable }) })

const TABS =
  '<div role="tablist"><button role="tab" aria-selected="true">One</button><button role="tab" aria-selected="false">Two</button></div>'

describe('the cursor sweep fails what it must', () => {
  test('a selected tab that shows a pointer', async () => {
    const found = await offend(TABS, "[aria-selected='true']{cursor:pointer}")
    expect(lines(found)).toMatch(/pointer-idle: .*One.*a pointer on the selected tab/)
    expect(found.length).toBe(1)
  })

  test('the law alone gives the selected tab the arrow and the other tab the pointer', async () => {
    expect(await offend(TABS)).toEqual([])
  })

  test('a checked radio that shows a pointer, an unchecked one that does not', async () => {
    const radios =
      '<div role="radiogroup"><button role="radio" aria-checked="true">A</button><button role="radio" aria-checked="false">B</button></div>'
    const found = await offend(radios, "[aria-checked='true']{cursor:pointer}")
    expect(lines(found)).toMatch(/the checked radio/)
    expect(await offend(radios)).toEqual([])
  })

  test('the link to the current page that shows a pointer', async () => {
    const nav = '<a href="#a" aria-current="page">Here</a><a href="#b">There</a>'
    expect(lines(await offend(nav, 'a{cursor:pointer}'))).toMatch(
      /pointer-idle: .*Here.*the link to the current page/,
    )
    expect(await offend(nav)).toEqual([])
  })

  test('the label of a text field that shows a pointer, and the label of a checkbox that keeps it', async () => {
    const labels =
      '<label>Name <input type="text" /></label><label for="t">Mail</label><input id="t" type="text" />' +
      '<label>Tick <input type="checkbox" /></label>'
    const found = await offend(labels, 'label{cursor:pointer}')
    expect(found.map((f) => f.detail).sort()).toEqual([
      'a pointer on the label of a text field',
      'a pointer on the label of a text field',
    ])
    expect(await offend(labels)).toEqual([])
  })

  test('the label of a switch beside it keeps its pointer', async () => {
    const field =
      '<div data-slot="field"><label for="s">Compact</label><button role="switch" id="s" aria-checked="false"></button></div>'
    expect(await offend(field)).toEqual([])
  })

  test('the pressed item of a single-choice segmented control, and of a multiple one', async () => {
    const group = (multiple: boolean): string =>
      `<div data-slot="segmented"${multiple ? ' data-multiple' : ''}><button aria-pressed="true">On</button><button aria-pressed="false">Off</button></div>`
    expect(await offend(group(true))).toEqual([])
    expect(await offend(group(false))).toEqual([])
    const found = await offend(group(false), "[aria-pressed='true']{cursor:pointer}")
    expect(lines(found)).toMatch(/pressed item of a single-choice segmented control/)
  })

  test('a pointer on text with nothing to click', async () => {
    const found = await offend('<p>Plain text</p>', 'p{cursor:pointer}')
    expect(lines(found)).toMatch(/pointer-idle: .*a pointer with no click target/)
  })

  test('a summary that cannot toggle', async () => {
    const found = await offend(
      '<details><summary>One</summary><summary>Two</summary>x</details>',
      'summary{cursor:pointer}',
    )
    expect(lines(found)).toMatch(/Two.*a summary that cannot toggle/)
    expect(found.length).toBe(1)
  })

  test('an element with a click handler and no pointer', async () => {
    const found = await offend('<div id="row">Open</div>', '', '#row')
    expect(lines(found)).toMatch(/click-no-pointer: .*Open/)
  })

  test('an element with a click handler marked activatable is clean', async () => {
    expect(await offend('<div data-activatable id="row">Open</div>', '', '#row')).toEqual([])
  })
})
