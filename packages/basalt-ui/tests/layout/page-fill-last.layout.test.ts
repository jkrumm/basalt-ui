/**
 * `Page fill="last"` in real Chrome: the last block ends one gutter above the bottom of an 820 px and
 * an 1100 px window with no page scroll, follows the window back down, and in a window it does not fit
 * keeps its floor while the page scrolls.
 *
 * Self-contained like `page-fill-last`: `fixture/page-fill-last.css` is compiled with the Tailwind CLI into
 * a temp directory and `fixture/page-fill-last-fixture.tsx` is bundled in memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
let scratch = ''

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'page-fill-last-'))
  const cssOut = join(scratch, 'page-fill-last.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'page-fill-last.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`page-fill-last: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'page-fill-last-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`page-fill-last: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" ` +
      `/><meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>page-fill-last</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

layout('Page fill="last"', () => {
  for (const block of ['chart', 'section', 'built']) {
    test(`${block}: ends at the bottom, and scrolls only when the floor does not fit`, async () => {
      const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
      await page.raw.evaluate((hash) => {
        location.hash = hash
      }, block)
      await page.raw.waitForSelector(`body[data-block="${block}"] [data-slot="card"]`)
      const at = async (height: number) => {
        await page.raw.setViewportSize({ width: 1440, height })
        await page.settle()
        return page.raw.evaluate(() => {
          const main = document.querySelector<HTMLElement>('[data-testid="main"]')!
          const cards = main.querySelectorAll<HTMLElement>('[data-slot="card"]')
          const card = cards[cards.length - 1]!.getBoundingClientRect()
          const inner = main.querySelector('[data-testid="canvas"], [data-slot="chart-box"]')
          return {
            gap: Math.round(window.innerHeight - card.bottom),
            overflow: main.scrollHeight - main.clientHeight,
            card: Math.round(card.height),
            inner: Math.round(inner?.getBoundingClientRect().height ?? 0),
          }
        })
      }
      const low = await at(820)
      const high = await at(1100)
      const back = await at(820)
      const short = await at(360)
      for (const m of [low, high, back]) {
        expect(m.gap).toBe(16)
        expect(m.overflow).toBe(0)
      }
      expect(high.card - low.card).toBe(280)
      expect(high.inner - low.inner).toBe(280)
      expect(back).toEqual(low)
      expect(short.card).toBeGreaterThanOrEqual(250)
      expect(short.overflow).toBeGreaterThan(0)
    })
  }
})
