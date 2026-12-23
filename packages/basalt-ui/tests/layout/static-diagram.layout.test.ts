/**
 * `SiteDiagram` of `basalt-ui/static` in real Chrome with the inline site script: the docs example's
 * picture follows the scroll, cuts under reduced motion, and reads without a script.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

import { factory } from '../../docs/examples/factory-diagram'
import { diagramFrame } from '../../src/static/diagram-model'
import { siteScript } from '../../src/static/site-script'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import { Parts } from './fixture/static-diagram-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let html = ''
let bare = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-diagram-'))
  const cssOut = join(scratch, 'static-diagram.generated.css')
  const built = Bun.spawnSync(
    [
      join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss'),
      '--input',
      join(FIXTURE_DIR, 'static-diagram.css'),
      '--output',
      cssOut,
    ],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-diagram: tailwind failed:\n${built.stderr.toString()}`)
  const css = readFileSync(cssOut, 'utf8')
  const body = renderToString(createElement(Parts))
  const page = (head: string): string =>
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-diagram</title>' +
    `<style>${css}</style>${head}</head><body>${body}</body></html>`
  html = page(`<script>${siteScript({}, ['diagram'])}</script>`)
  bare = page('')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

type Page = Awaited<ReturnType<typeof openDocument>>

/** Scrolls until the reading line (mid screen) is at `progress` between the steps' middles. */
const scrollToScene = (page: Page, progress: number): Promise<void> =>
  page.raw.evaluate(async (at) => {
    const centres = [...document.querySelectorAll('[data-step]')].map((step) => {
      const box = step.getBoundingClientRect()
      return box.top + box.height / 2 + scrollY
    })
    const i = Math.min(Math.floor(at), centres.length - 2)
    const [a = 0, b = 0] = [centres[i], centres[i + 1]]
    scrollTo({ top: a + (b - a) * (at - i) - innerHeight / 2, behavior: 'instant' })
    for (let n = 0; n < 4; n++) await new Promise((done) => requestAnimationFrame(done))
  }, progress)

const transform = (page: Page, id: string): Promise<string | null> =>
  page.raw.$eval(`[data-node="${id}"]`, (el) => el.getAttribute('transform'))

/** The picture's own `transform` of a node, as `diagramFrame` draws it. */
const drawn = (progress: number, id: string): number[] =>
  diagramFrame(factory, progress)
    .nodes.find((n) => n.id === id)
    ?.box.slice(0, 2) ?? []

const at = async (page: Page, id: string): Promise<number[]> =>
  ((await transform(page, id))?.match(/[\d.]+/g) ?? []).map(Number)

layout('static diagram', () => {
  test('a scrolled node travels to where the next scene puts it', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    await scrollToScene(page, 0)
    expect(await at(page, 'a')).toEqual(drawn(0, 'a'))
    await scrollToScene(page, 0.5)
    const halfway = await at(page, 'a')
    for (const [i, value] of drawn(0.5, 'a').entries()) expect(halfway[i]).toBeCloseTo(value, -1)
    await scrollToScene(page, 1)
    expect(await at(page, 'a')).toEqual(drawn(1, 'a'))
  })

  test('a second line that changes is switched by attribute', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    const shown = (): Promise<(string | null)[]> =>
      page.raw.$$eval('[data-node="you"] .sub:not([display="none"])', (lines) =>
        lines.map((line) => line.textContent),
      )
    await scrollToScene(page, 0)
    expect(await shown()).toEqual(['what should be built'])
    await scrollToScene(page, 5)
    expect(await shown()).toEqual(['twice per hundred changes'])
  })

  test('under reduced motion it cuts and then stays', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'reduce' })
    await page.settle()
    await scrollToScene(page, 0.4)
    expect(await at(page, 'a')).toEqual(drawn(0, 'a'))
    await scrollToScene(page, 0.6)
    const cut = await transform(page, 'a')
    expect(await at(page, 'a')).toEqual(drawn(1, 'a'))
    await scrollToScene(page, 0.9)
    expect(await transform(page, 'a')).toBe(cut)
  })

  test('on a phone the picture stays in view and nothing scrolls sideways', async () => {
    const page = await openDocument(html, PHONE, { reducedMotion: 'no-preference' })
    await page.settle()
    await page.raw.evaluate(async () => {
      document.querySelectorAll('[data-step]')[3]?.scrollIntoView({ block: 'center' })
      for (let n = 0; n < 4; n++) await new Promise((done) => requestAnimationFrame(done))
    })
    const box = await page.raw.$eval('[data-stage]', (el) => {
      const rect = el.getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom, height: innerHeight }
    })
    expect(box.top).toBeGreaterThanOrEqual(-0.5)
    expect(box.bottom).toBeLessThan(box.height)
    const wide = await page.raw.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(wide).toBe(false)
  })

  test('without a script the first scene and every step show', async () => {
    const page = await openDocument(bare, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    expect(await at(page, 'a')).toEqual(drawn(0, 'a'))
    const steps = await page.raw.$$eval('[data-step]', (items) =>
      items.map(
        (el) =>
          el instanceof HTMLElement &&
          getComputedStyle(el).visibility === 'visible' &&
          el.offsetHeight > 0,
      ),
    )
    expect(steps).toEqual(factory.scenes.map(() => true))
  })
})
