/**
 * `PhotoStage` in WebKit, the engine of rb's Mac app; the browser tier is Chromium only. A step to a
 * near photo shows a complete picture in the next frame, and Safari's pinch events zoom. Playwright
 * cannot pinch, so the events are dispatched with the fields Safari gives them.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const FIXTURE = join(import.meta.dirname, 'fixture')

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

let browser: Browser | null = null
let page: Page

beforeAll(async () => {
  if (!ready) return
  const html = await compileFixtureDocument({
    name: 'photo-stage',
    css: join(FIXTURE, 'photo-stage.css'),
    entry: join(FIXTURE, 'photo-stage-fixture.tsx'),
    plugins: [basaltSource],
    theme: 'light',
  })
  const url = (await openDocument(html, DESKTOP_1440)).raw.url()
  browser = await launchWebkit()
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  page = await context.newPage()
  await page.goto(url)
  await page.waitForFunction(() => {
    const layers = [...document.querySelectorAll('[data-photo]')]
    return (
      layers.length === 5 &&
      layers.every((layer) =>
        [...layer.querySelectorAll<HTMLImageElement>('img[data-ready]')].some(
          (img) => Math.max(img.naturalWidth, img.naturalHeight) > 1280,
        ),
      )
    )
  })
}, 180_000)

afterAll(async () => {
  await browser?.close()
  await closeLayoutSuite()
}, CLOSE_BUDGET_MS)

layout('PhotoStage in WebKit', () => {
  test('a step to a near photo shows a complete, sharp picture in the next frame', async () => {
    const seen = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const root = document.querySelector('[data-slot="photo-stage"]')!
          root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
          requestAnimationFrame(() => {
            const layer = document.querySelector<HTMLElement>('[data-current]')!
            const top = [...layer.querySelectorAll('img')]
              .filter((img) => getComputedStyle(img).visibility === 'visible')
              .at(-1)
            resolve({
              photo: layer.dataset['photo'],
              complete: top?.complete,
              sharp: top !== undefined && top.naturalHeight > 1280,
            })
          })
        }),
    )
    expect(seen).toEqual({ photo: 'p3', complete: true, sharp: true })
  }, 30_000)

  test('gesturestart and gesturechange zoom about the fingers', async () => {
    const zoom = await page.evaluate(() => {
      const root = document.querySelector('[data-slot="photo-stage"]')!
      const picture = () =>
        document.querySelector('[data-current] > [data-picture]')!.getBoundingClientRect()
      const send = (type: string, scale: number): boolean => {
        const event = new Event(type, { bubbles: true, cancelable: true })
        Object.assign(event, { scale, clientX: 720, clientY: 450 })
        return !root.dispatchEvent(event)
      }
      const before = picture().width
      const taken = [send('gesturestart', 1), send('gesturechange', 1.5), send('gesturechange', 2)]
      return { taken, by: picture().width / before }
    })
    expect(zoom.taken).toEqual([true, true, true])
    expect(zoom.by).toBeCloseTo(2, 1)
  }, 30_000)
})
