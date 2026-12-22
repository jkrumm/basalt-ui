/**
 * States of a shipped part that only real geometry shows: a scrolling linked list draws its focus ring
 * on the port, since the list is taller than it; a `bad` capsule is broken; a failed page summary wraps.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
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

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'part-states-'))
  const cssOut = join(scratch, 'part-states.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'part-states.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`part-states: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'part-states-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`part-states: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>part-states</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${moduleCss}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: typeof PHONE): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-slot="row-list-row"]')
  await page.settle()
  return page
}

layout('part states', () => {
  test('a focused scrolling list draws its ring on the scroll port', async () => {
    const page = await open(PHONE)
    await page.raw.focus('[data-slot="row-list"] ul')
    await page.raw.keyboard.press('ArrowDown')
    const ring = await page.raw.evaluate(() => {
      const list = document.activeElement as HTMLElement
      const port = list.closest('[data-slot="list-scroll"]') as HTMLElement
      return {
        list: getComputedStyle(list).outlineStyle,
        port: getComputedStyle(port).outlineStyle,
        width: getComputedStyle(port).outlineWidth,
        taller: list.offsetHeight > port.clientHeight,
      }
    })
    expect(ring).toEqual({ list: 'none', port: 'solid', width: '2px', taller: true })
  })

  test('a failed page summary shows its whole message on a phone', async () => {
    const page = await open(PHONE)
    const text = await page.raw.evaluate(() => {
      const el = document.querySelector('[data-slot="page-summary-error"] span') as HTMLElement
      return { cut: el.scrollWidth > el.clientWidth, overflow: getComputedStyle(el).textOverflow }
    })
    expect(text).toEqual({ cut: false, overflow: 'clip' })
  })

  test('only a bad capsule is broken', async () => {
    const page = await open(DESKTOP_1440)
    const masks = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-slot="spark-bar"]')].map(
        (el) => getComputedStyle(el).maskImage !== 'none',
      ),
    )
    expect(masks).toEqual([false, true, false, true])
  })
})
