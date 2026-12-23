/**
 * `data-motion="reduced"` in real Chrome, with the system's reduced-motion setting off: nothing is in
 * `document.getAnimations()` while a Button, a Menu and Bars charts change state. Asserted here
 * because happy-dom has no animations. The menu popup is portaled to `<body>`, so the whole-app case
 * puts the attribute on `<html>`; the subtree case covers what stays inside the subtree.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let css = ''
let js = ''
let scratch = ''

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'motion-still-'))
  const cssOut = join(scratch, 'motion-still.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const built = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'motion-still.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`motion-still: tailwind failed:\n${built.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'motion-still-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`motion-still: the fixture did not build:\n${build.logs.join('\n')}`)
  // The chart's own CSS module (the bar arrival) comes out of the bundle, beside the script.
  const modules = await Promise.all(
    build.outputs.filter((output) => output.path.endsWith('.css')).map((output) => output.text()),
  )
  css = [readFileSync(cssOut, 'utf8'), ...modules].join('\n')
  js = (await build.outputs[0]!.text()).replaceAll('</script', '<\\/script')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(still: 'html' | 'subtree' | 'off'): Promise<LayoutPage> {
  const attribute = ' data-motion="reduced"'
  const page = await openDocument(
    `<!doctype html><html lang="en"${still === 'html' ? attribute : ''}><head><meta charset="utf-8" />` +
      `<title>motion-still</title><style>${css}</style></head><body>` +
      `<div id="root"${still === 'subtree' ? attribute : ''}></div>` +
      `<script type="module">${js}</script></body></html>`,
    DESKTOP_1440,
    { reducedMotion: 'no-preference', pointer: 'fine' },
  )
  await page.raw.waitForSelector('[data-testid="ms-enters"] svg')
  return page
}

/** What is in `getAnimations()` right after the next two frames, as readable names. */
const animations = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate(async () => {
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    )
    return document.getAnimations().map((animation) => {
      const target = (animation.effect as KeyframeEffect | null)?.target
      return `${animation.constructor.name} ${target?.tagName ?? ''}`
    })
  })

/** The drawn blocks' heights, the unpainted bar under them left out. */
const blockHeights = (page: LayoutPage): Promise<number[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-testid="ms-units"] .ts-chart__bar-y rect')]
      .filter((bar) => bar.getAttribute('fill') !== 'transparent')
      .map((bar) => Math.round(bar.getBoundingClientRect().height)),
  )

const barHeights = (page: LayoutPage, id: string): Promise<number[]> =>
  page.raw.evaluate(
    (testid) =>
      [...document.querySelectorAll(`[data-testid="${testid}"] svg rect`)]
        .map((bar) => Math.round(bar.getBoundingClientRect().height))
        .filter((height) => height > 1),
    id,
  )

async function change(page: LayoutPage, menu: boolean): Promise<string[]> {
  const seen = await animations(page)
  await page.raw.hover('[data-testid="ms-change"]')
  seen.push(...(await animations(page)))
  await page.raw.click('[data-testid="ms-change"]')
  seen.push(...(await animations(page)))
  if (menu) {
    await page.raw.click('[data-testid="ms-menu"]')
    await page.raw.waitForSelector('[role="menuitem"]')
    seen.push(...(await animations(page)))
    await page.raw.keyboard.press('Escape')
    seen.push(...(await animations(page)))
  }
  return seen
}

layout('data-motion="reduced" with the system setting off', () => {
  test('without the attribute the same page animates', async () => {
    const page = await open('off')
    expect((await change(page, true)).length).toBeGreaterThan(0)
  })

  test('a delayed block is held back past every later draw, hover included', async () => {
    const page = await open('off')
    await page.settle()
    await new Promise((done) => setTimeout(done, 800))
    // 4 + 5 + 6 + 7 blocks; the first of each bar arrived, the others wait 60 s.
    const arrived = async (): Promise<number> =>
      (await blockHeights(page)).filter((h) => h > 1).length
    expect((await blockHeights(page)).length).toBe(22)
    expect(await arrived()).toBe(4)
    // A redraw keeps the rects, so an arrived block does not grow again.
    const first = await page.raw.$('[data-testid="ms-units"] .ts-chart__bar-y rect')
    await page.raw.hover('[data-testid="ms-units"] svg')
    await page.settle()
    expect(await arrived()).toBe(4)
    expect(
      await first?.evaluate(
        (rect) => rect.isConnected && rect.getAnimations().every((a) => a.playState === 'finished'),
      ),
    ).toBe(true)
  })

  test('under data-motion="reduced" every block is there at once', async () => {
    const page = await open('html')
    await page.settle()
    expect((await blockHeights(page)).filter((h) => h > 1).length).toBe(22)
  })

  test('on <html>, nothing is in getAnimations() and the bars are drawn at once', async () => {
    const page = await open('html')
    // Every bar waits 2 s to arrive: the same boxes as the chart with no arrival means none waited.
    const timed = await barHeights(page, 'ms-enters')
    expect(timed.length).toBeGreaterThanOrEqual(4)
    expect(timed).toEqual(await barHeights(page, 'ms-bars'))
    expect(await change(page, true)).toEqual([])
  })

  test('on a subtree, what stays inside it holds still', async () => {
    const page = await open('subtree')
    expect(await change(page, false)).toEqual([])
  })

  test('set after mount, a bar that arrives later holds still', async () => {
    const page = await open('off')
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'))
    await page.settle()
    expect(await change(page, true)).toEqual([])
  })
})
