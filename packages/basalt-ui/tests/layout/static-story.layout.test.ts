/**
 * `SiteStory` and `SiteSplit` of `basalt-ui/static` in real Chrome, from a document with no script:
 * the sticky stage follows the step at the middle of the screen, and every case without it stacks the
 * steps with their pictures. A jsdom run cannot see this: it needs scroll timelines and the compiled
 * sheet.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import { Parts, TooMany } from './fixture/static-story-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const STEPS = ['open', 'vote', 'reveal'] as const

let scratch = ''
let html = ''
let unsupported = ''
let sixSteps = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-story-'))
  const cssOut = join(scratch, 'static-story.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const built = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'static-story.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-story: tailwind failed:\n${built.stderr.toString()}`)
  const css = readFileSync(cssOut, 'utf8')
  const body = renderToString(createElement(Parts))
  const page = (sheet: string, content: string = body): string =>
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-story</title>' +
    `<style>${sheet}</style></head><body>${content}</body></html>`
  html = page(css)
  sixSteps = page(css, renderToString(createElement(TooMany)))
  // A browser without scroll timelines fails the feature query; Chrome has them, so the query is
  // rewritten to one nothing matches.
  const without = css.replaceAll('animation-timeline: view()', 'animation-timeline: none-such()')
  if (without === css) throw new Error('static-story: the sheet carries no feature query to break')
  unsupported = page(without)
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

type Page = Awaited<ReturnType<typeof openDocument>>

/** The stages a reader sees: painted and on screen. */
const onScreen = (page: Page): Promise<string[]> =>
  page.raw.$$eval('[data-stage]', (stages) =>
    stages
      .filter((el) => el.closest('.site-story') !== null)
      .filter((el) => {
        const box = el.getBoundingClientRect()
        return (
          getComputedStyle(el).visibility === 'visible' && box.bottom > 0 && box.top < innerHeight
        )
      })
      .map((el) => el.getAttribute('data-stage') ?? ''),
  )

/** Scrolls until the step's heading sits at the middle of the screen, then waits two frames. */
const scrollToStep = (page: Page, index: number): Promise<void> =>
  page.raw.evaluate(async (at) => {
    const heading = document.querySelectorAll('.site-story h3')[at]
    heading?.scrollIntoView({ block: 'center', behavior: 'instant' })
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  }, index)

/**
 * Every stage painted and nothing sticky. On a phone each box sits under the one before; from 64rem a
 * step's text and stage share a row, on alternating sides, and each row sits under the one before.
 */
async function expectStacked(
  page: Page,
  steps: number = STEPS.length,
  rows: boolean = false,
): Promise<void> {
  const boxes = await page.raw.$$eval('.site-story > *', (children) =>
    children.map((el) => {
      const box = el.getBoundingClientRect()
      return {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
        visibility: getComputedStyle(el).visibility,
        position: getComputedStyle(el).position,
      }
    }),
  )
  expect(boxes).toHaveLength(steps * 2)
  for (const box of boxes) {
    expect(box.visibility).toBe('visible')
    expect(box.position).toBe('static')
  }
  if (!rows) {
    for (const [i, box] of boxes.entries())
      if (i > 0) expect(box.top).toBeGreaterThanOrEqual((boxes[i - 1]?.bottom ?? 0) - 0.5)
    return
  }
  for (let step = 0; step < steps; step++) {
    const text = boxes[2 * step]
    const stage = boxes[2 * step + 1]
    if (!text || !stage) throw new Error('missing box')
    // One row: they overlap vertically and never horizontally.
    expect(Math.min(text.bottom, stage.bottom)).toBeGreaterThan(Math.max(text.top, stage.top))
    const textFirst = step % 2 === 0
    const [first, second] = textFirst ? [text, stage] : [stage, text]
    expect(first.right).toBeLessThanOrEqual(second.left + 0.5)
    // The row sits under the previous one.
    const before = boxes.slice(0, 2 * step)
    const above = Math.max(...before.map((box) => box.bottom), Number.NEGATIVE_INFINITY)
    expect(Math.min(text.top, stage.top)).toBeGreaterThanOrEqual(above - 0.5)
  }
}

layout('static story', () => {
  test('on a wide screen the stage shows the step at the middle of the screen', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    for (const [index, name] of STEPS.entries()) {
      await scrollToStep(page, index)
      expect(await onScreen(page)).toEqual([name])
    }
    // Back up: the timelines run both ways.
    await scrollToStep(page, 0)
    expect(await onScreen(page)).toEqual(['open'])
  })

  test('the stage holds still while the text scrolls past it', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    const top = (): Promise<number> =>
      page.raw.$eval(
        '[data-stage="vote"]',
        (el) => el.parentElement?.getBoundingClientRect().top ?? 0,
      )
    await scrollToStep(page, 1)
    const before = await top()
    await page.raw.evaluate(() => scrollBy({ top: 120, behavior: 'instant' }))
    expect(await top()).toBeCloseTo(before, 0)
  })

  test('without scroll timelines the steps stack with their pictures', async () => {
    const page = await openDocument(unsupported, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    await expectStacked(page, STEPS.length, true)
  })

  test('under reduced motion, by the system or the page, the steps stack', async () => {
    const system = await openDocument(html, DESKTOP_1440, { reducedMotion: 'reduce' })
    await system.settle()
    await expectStacked(system, STEPS.length, true)
    const own = await openDocument(html, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await own.settle()
    await own.raw.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'))
    await expectStacked(own, STEPS.length, true)
  })

  test('with more steps than the stage pairs, they stack', async () => {
    const page = await openDocument(sixSteps, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    await expectStacked(page, 6, true)
  })

  test('the fallback leaves no half row empty: each side holds a text or a stage', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'reduce' })
    await page.settle()
    const rows = await page.raw.$$eval('.site-story > :nth-child(odd)', (texts) =>
      texts.map((text) => {
        const stage = text.nextElementSibling?.getBoundingClientRect()
        const box = text.getBoundingClientRect()
        const frame = text.parentElement?.getBoundingClientRect()
        return {
          textShare: box.width / (frame?.width ?? 1),
          stageShare: (stage?.width ?? 0) / (frame?.width ?? 1),
        }
      }),
    )
    for (const row of rows) {
      // One column would give each a share near 1.
      expect(row.textShare).toBeGreaterThan(0.3)
      expect(row.textShare).toBeLessThan(0.6)
      expect(row.stageShare).toBeGreaterThan(0.3)
      expect(row.stageShare).toBeLessThan(0.6)
    }
  })

  test('on a phone the steps stack', async () => {
    const page = await openDocument(html, PHONE, { reducedMotion: 'no-preference' })
    await page.settle()
    await expectStacked(page)
  })

  test('a split gives its media at least half the width and bleeds it to the edge', async () => {
    const page = await openDocument(html, DESKTOP_1440, { reducedMotion: 'no-preference' })
    await page.settle()
    const splits = await page.raw.$$eval('[data-slot="site-split"]', (sections) =>
      sections.map((section) => {
        const outer = section.getBoundingClientRect()
        const media = section.querySelector('[data-stage]')?.parentElement?.getBoundingClientRect()
        const frame = section.firstElementChild?.getBoundingClientRect()
        return {
          start: (media?.left ?? 0) - outer.left,
          end: outer.right - (media?.right ?? 0),
          share: (media?.width ?? 0) / (frame?.width ?? 1),
        }
      }),
    )
    expect(splits[0]?.end).toBeCloseTo(0, 0)
    expect(splits[1]?.start).toBeCloseTo(0, 0)
    for (const split of splits) expect(split.share).toBeGreaterThanOrEqual(0.5)
    const scrolls = await page.raw.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(scrolls).toBe(false)
  })
})
