/**
 * The `Lightbox` thumbnail strip over 10,000 pictures in real Chrome: the window's spacers keep the
 * strip as wide as the whole gallery, the shown thumbnail is centred, a scroll draws what it arrives
 * at, a mouse drag and a touch drag change the picture, and a plain click still jumps. Asserted here
 * because happy-dom has no geometry, no scrolling and no pointer capture.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let html = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'lightbox-strip-'))
  const cssOut = join(scratch, 'lightbox-strip.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'lightbox-strip.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`lightbox-strip: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'lightbox-strip-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`lightbox-strip: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  // The chart CSS modules come out as sibling artifacts: inline them and the table's tier sheet.
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')
  html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>lightbox-strip</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
    `<style>${moduleCss}</style></head>` +
    `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const STRIP = 'ul[aria-label="Pictures"]'
const SHOWN = `${STRIP} [aria-current="true"]`

async function open(viewport: Viewport, pointer: 'coarse' | 'fine'): Promise<LayoutPage> {
  const page = await openDocument(html, viewport, { pointer })
  await page.raw.waitForSelector(SHOWN)
  await page.settle()
  return page
}

const shownName = (page: LayoutPage): Promise<string | null> =>
  page.raw.getAttribute(SHOWN, 'aria-label')

/** The strip's own geometry: its scroll width in thumbnail pitches and how far the shown one is off centre. */
const geometry = (page: LayoutPage): Promise<{ run: number; off: number; images: number }> =>
  page.raw.evaluate((selector) => {
    const strip = document.querySelector<HTMLElement>(selector)!
    const shown = strip.querySelector<HTMLElement>('[aria-current="true"]')!
    const box = strip.getBoundingClientRect()
    const own = shown.getBoundingClientRect()
    const pitch = shown.offsetWidth + parseFloat(getComputedStyle(strip).columnGap)
    return {
      run: strip.scrollWidth / pitch,
      off: Math.abs(own.x + own.width / 2 - (box.x + box.width / 2)),
      images: document.querySelectorAll('[data-slot="lightbox"] img').length,
    }
  }, STRIP)

/** The middle of the shown thumbnail, where a drag starts. */
async function grip(page: LayoutPage): Promise<{ x: number; y: number; pitch: number }> {
  const box = (await page.raw.locator(SHOWN).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, pitch: box.width + 8 }
}

layout('Lightbox strip over 10,000 pictures', () => {
  for (const [name, viewport, pointer] of [
    ['a fine pointer', DESKTOP_1440, 'fine'],
    ['a touch phone', PHONE, 'coarse'],
  ] as const) {
    test(`${name}: it is as wide as the gallery, centred on the shown one, with few images`, async () => {
      const page = await open(viewport, pointer)
      const { run, off, images } = await geometry(page)
      expect(Math.abs(run - 10_000)).toBeLessThan(1)
      expect(off).toBeLessThan(2)
      expect(images).toBeLessThan(300)
    })
  }

  test('a scroll far from the shown one draws the thumbnails there', async () => {
    const page = await open(DESKTOP_1440, 'fine')
    await page.raw.evaluate((selector) => {
      const strip = document.querySelector<HTMLElement>(selector)!
      strip.scrollLeft = strip.scrollWidth * 0.1
    }, STRIP)
    await page.raw.waitForSelector(`${STRIP} [aria-label="Picture 1010"]`)
  })

  test('a mouse drag changes the picture, and a click still jumps', async () => {
    const page = await open(DESKTOP_1440, 'fine')
    const { x, y, pitch } = await grip(page)
    await page.raw.mouse.move(x, y)
    await page.raw.mouse.down()
    await page.raw.mouse.move(x - pitch * 4, y, { steps: 8 })
    await page.raw.mouse.up()
    await page.settle()
    expect(await shownName(page)).toBe('Picture 5005')
    expect((await geometry(page)).off).toBeLessThan(2)
    await page.raw.click(`${STRIP} [aria-label="Picture 5008"]`)
    await page.settle()
    expect(await shownName(page)).toBe('Picture 5008')
  })

  test('a touch drag changes the picture', async () => {
    const page = await open(PHONE, 'coarse')
    const { x, y, pitch } = await grip(page)
    const touch = await page.raw.context().newCDPSession(page.raw)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at === undefined ? [] : [{ x: at, y }],
      })
    await send('touchStart', x)
    for (let step = 1; step <= 8; step++) await send('touchMove', x - (pitch * 3 * step) / 8)
    await send('touchEnd')
    await page.settle()
    expect(await shownName(page)).toBe('Picture 5004')
  })
})
