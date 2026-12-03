/**
 * Category x ticks and the spoken tooltip, in real Chrome: the first label of a band axis never meets the
 * lowest y label, and a keyboard step says its reading as a sentence. happy-dom has no geometry.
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
  scratch = mkdtempSync(join(tmpdir(), 'charts-band-edge-'))
  const cssOut = join(scratch, 'charts-band-edge.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'charts-band-edge.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`charts-band-edge: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'charts-band-edge-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`charts-band-edge: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>charts-band-edge</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${moduleCss}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport, scheme?: 'dark'): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce')
  await page.raw.waitForSelector('[data-testid="w52"] svg')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

/** Pairs of axis labels that cover each other by more than a hairline (the shot's own rule), at one width. */
const meetingTicks = (page: LayoutPage, width: number): Promise<string[]> =>
  page.raw.evaluate(async (w) => {
    document.querySelector('main')!.style.width = `${w}px`
    // The chart measures its box through a ResizeObserver, then redraws.
    await new Promise((resolve) => setTimeout(resolve, 150))
    return [...document.querySelectorAll('section')].flatMap((section) => {
      const texts = [...section.querySelectorAll('g.ts-chart__axes text')].map((node) => ({
        text: node.textContent,
        box: node.getBoundingClientRect(),
      }))
      return texts.flatMap((a, i) =>
        texts
          .slice(i + 1)
          .filter(
            (b) =>
              Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 2 &&
              Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 2,
          )
          .map((b) => `${w} ${section.dataset['testid']}: ${a.text} x ${b.text}`),
      )
    })
  }, width)

layout('bars with a category x', () => {
  test('no two axis labels meet from a phone to a wide desktop', async () => {
    const page = await open({ name: 'wide', width: 1800, height: 1200 })
    const meets: string[] = []
    for (let width = 320; width <= 1800; width += 120)
      meets.push(...(await meetingTicks(page, width)))
    expect(meets).toEqual([])
  }, 60_000)

  test('a keyboard step says title, label and value apart, once', async () => {
    const page = await open(PHONE)
    await page.raw.locator('[data-testid="w52"] [tabindex="0"]').first().focus()
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.keyboard.press('ArrowRight')
    await page.settle()
    await page.raw.waitForTimeout(300)
    const live = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[aria-live]')]
        .map((node) => node.textContent)
        .filter((text) => text !== ''),
    )
    expect(live).toEqual(['Dec 29, Rounds: 174'])
  }, 60_000)
})
