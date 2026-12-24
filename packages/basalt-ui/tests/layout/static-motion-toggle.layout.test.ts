/**
 * `SiteMotionToggle` of `basalt-ui/static` in real Chrome with the inline site script: a press rests
 * the motion of its `main`, the button's name turns to the play word, and the choice outlives a reload.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteMotionToggle } from '../../src/static/motion-toggle'
import { siteScript } from '../../src/static/site-script'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let html = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-motion-toggle-'))
  const out = join(scratch, 'static-motion-toggle.generated.css')
  const built = Bun.spawnSync(
    [
      join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss'),
      '--input',
      join(import.meta.dirname, 'fixture', 'static-motion-toggle.css'),
      '--output',
      out,
    ],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-motion-toggle: tailwind failed:\n${built.stderr.toString()}`)
  const css = readFileSync(out, 'utf8')
  const body = renderToStaticMarkup(
    createElement(
      'main',
      null,
      createElement('div', { id: 'loop' }, 'moving'),
      createElement(SiteMotionToggle, { pause: 'Pause motion', play: 'Play motion' }),
    ),
  )
  html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>static-motion-toggle</title>' +
    `<style>${css}@keyframes loop{to{opacity:.5}}#loop{animation:loop 1s linear infinite}</style>` +
    `<script>${siteScript({}, ['motion'])}</script></head><body>${body}</body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

type Page = Awaited<ReturnType<typeof openDocument>>

const state = (page: Page): Promise<{ motion: string | null; animation: string }> =>
  page.raw.evaluate(() => ({
    motion: document.querySelector('main')?.getAttribute('data-motion') ?? null,
    animation: getComputedStyle(document.querySelector('#loop') as Element).animationName,
  }))

const named = (page: Page, name: string): Promise<number> =>
  page.raw.getByRole('button', { name, exact: true }).count()

layout('SiteMotionToggle', () => {
  test('a press rests the motion, renames the button and is kept over a reload', async () => {
    const page = await openDocument(html, DESKTOP_1440)
    await page.raw.emulateMedia({ reducedMotion: 'no-preference' })
    expect(await state(page)).toEqual({ motion: null, animation: 'loop' })
    const box = await page.raw.locator('button').boundingBox()
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(24)

    await page.raw.evaluate(() => {
      document.addEventListener('basalt:motion', (event) => {
        document.title = String((event as CustomEvent<{ paused: boolean }>).detail.paused)
      })
    })
    await page.raw.getByRole('button', { name: 'Pause motion', exact: true }).click()
    expect(await state(page)).toEqual({ motion: 'reduced', animation: 'none' })
    expect(await named(page, 'Play motion')).toBe(1)
    expect(await page.raw.title()).toBe('true')

    await page.raw.reload()
    expect(await state(page)).toEqual({ motion: 'reduced', animation: 'none' })
    expect(await named(page, 'Play motion')).toBe(1)

    await page.raw.getByRole('button', { name: 'Play motion', exact: true }).click()
    expect(await state(page)).toEqual({ motion: null, animation: 'loop' })
    await page.raw.reload()
    expect(await state(page)).toEqual({ motion: null, animation: 'loop' })
  })

  test('under reduced motion the button is hidden', async () => {
    const page = await openDocument(html, DESKTOP_1440)
    await page.raw.emulateMedia({ reducedMotion: 'reduce' })
    expect(await page.raw.locator('button').isVisible()).toBe(false)
  })

  test('with JavaScript off the button is hidden', async () => {
    const page = await openDocument(html, DESKTOP_1440, {
      reducedMotion: 'no-preference',
      javaScript: false,
    })
    expect(await page.raw.locator('button').count()).toBe(1)
    expect(await page.raw.locator('button').isVisible()).toBe(false)
  })
})
