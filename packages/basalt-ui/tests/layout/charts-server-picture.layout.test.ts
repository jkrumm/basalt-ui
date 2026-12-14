/**
 * The server picture in real Chrome: it shows only in a box of the width it was drawn for, so no
 * box scales it (and its tick labels) before the engine measures; hydrated, every chart fills its
 * own box.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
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

let markup = ''

beforeAll(async () => {
  if (!ready) return
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'charts-server-picture-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`charts-server-picture: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  const css = await Promise.all(
    build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()),
  )
  markup =
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>charts-server-picture</title><style>body{margin:0}${css.join('')}</style></head>` +
    `<body><div id="root"></div>` +
    `<script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`
})

type Picture = { box: number; svg: number; shown: boolean; viewBox: string }

/** Per box: its width, the svg's, and whether the svg sits in the box or is parked off the page. */
const pictures = (page: LayoutPage): Promise<Record<string, Picture>> =>
  page.raw.evaluate(() =>
    Object.fromEntries(
      ['wide', 'drawn', 'phone'].map((id) => {
        const box = document.querySelector(`[data-testid="${id}"] [data-basalt-box]`)!
        const svg = box.querySelector('svg.ts-chart')!
        const at = svg.getBoundingClientRect()
        const frame = box.getBoundingClientRect()
        return [
          id,
          {
            box: frame.width,
            svg: at.width,
            shown: Math.abs(at.top - frame.top) < 1,
            viewBox: svg.getAttribute('viewBox')!,
          },
        ]
      }),
    ),
  )

layout('the server picture', () => {
  test('is never scaled: it shows at its own width and nowhere else', async () => {
    const page = await openDocument(markup, DESKTOP_1440)
    await page.raw.waitForSelector('svg.ts-chart')
    const shipped = await pictures(page)
    expect(shipped['wide']!.shown).toBe(false)
    expect(shipped['phone']!.shown).toBe(false)
    expect(shipped['drawn']).toEqual({ box: 640, svg: 640, shown: true, viewBox: '0 0 640 220' })

    await page.raw.evaluate(() => (window as unknown as { hydrate: () => void }).hydrate())
    await page.raw.waitForFunction(() =>
      [...document.querySelectorAll('svg.ts-chart')].every(
        (svg) =>
          svg.getAttribute('viewBox')!.split(' ')[2] ===
          String(Math.round(svg.closest('[data-basalt-box]')!.getBoundingClientRect().width)),
      ),
    )
    await page.settle()
    for (const picture of Object.values(await pictures(page))) {
      expect(picture.shown).toBe(true)
      expect(picture.svg).toBe(picture.box)
    }
  })
})
