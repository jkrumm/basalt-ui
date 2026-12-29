/**
 * What a card and its neighbours do, frame by frame, on a windowed `Board` whose answer comes back
 * after a delay, in Chromium and in WebKit: a dropped card is never drawn back at its old place or
 * at two places, and whatever changes place on an answer (a move, an undo) slides there.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')

type Frame = Record<string, { x: number; y: number; shown: number }[]>
type Recording = { frames: Frame[]; dropAt: number }

/** The id `CardSlides` gives its animations. */
const SLIDE = 'basalt-board-slide'
/** How far a slide moves on from one sampled frame to the next, ms. */
const FRAME_MS = 16

/**
 * Records every card's place once per frame, and the frame the drop fell in. A slide runs on the
 * recording's clock, one `FRAME_MS` a frame: on the wall clock a stalled frame of a loaded runner
 * covers most of the way at once, which reads as a jump.
 */
const record = (page: Page): Promise<void> =>
  page.evaluate(
    ([slide, step]) => {
      const played = new Map<Animation, number>()
      const recording: Recording = { frames: [], dropAt: -1 }
      Object.assign(window, { recording })
      addEventListener('drop', () => (recording.dropAt = recording.frames.length), true)
      const sample = (): void => {
        for (const animation of document.getAnimations()) {
          if (animation.id !== slide) continue
          const before = played.get(animation)
          const at = before === undefined ? 0 : before + step
          played.set(animation, at)
          animation.pause()
          if (at < Number(animation.effect!.getTiming().duration)) animation.currentTime = at
          else animation.finish()
        }
        const frame: Frame = {}
        for (const card of document.querySelectorAll('[data-slot="board"] [data-card-id]')) {
          const box = card.getBoundingClientRect()
          if (box.height === 0) continue
          let shown = 1
          for (let node: Element | null = card; node !== null; node = node.parentElement) {
            shown *= Number(getComputedStyle(node).opacity)
          }
          ;(frame[card.getAttribute('data-card-id')!] ??= []).push({ x: box.x, y: box.y, shown })
        }
        recording.frames.push(frame)
        if ((window as unknown as { recording: Recording }).recording === recording)
          requestAnimationFrame(sample)
      }
      sample()
    },
    [SLIDE, FRAME_MS] as const,
  )

const read = async (page: Page): Promise<Recording> => {
  await page.waitForTimeout(800)
  // A slow runner samples few frames in that time: every slide is played to its end.
  await page.waitForFunction(
    (slide) => document.getAnimations().every((animation) => animation.id !== slide),
    SLIDE,
  )
  return page.evaluate(() => (window as unknown as { recording: Recording }).recording)
}

const card = (id: string): string => `[data-slot="board"] [data-card-id="${id}"]`

const columnOf = (page: Page, id: string): Promise<string> =>
  page.locator(card(id)).evaluate((el) => el.closest('[data-column]')!.getAttribute('data-column')!)

const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y)

const twice = (frames: Frame[]): string[] =>
  frames.flatMap((frame, at) =>
    Object.entries(frame)
      .filter(([, places]) => places.length > 1)
      .map(([id]) => `${id} drawn twice in frame ${at}`),
  )

/**
 * The cards of `frames` that move against their way (`back`) or cross it in one frame (`jump`).
 * A card in only some of the frames (a windowed row mounting) is judged on those it is in.
 */
function faults(frames: Frame[], except: string[] = []): { back: string[]; jump: string[] } {
  const back: string[] = []
  const jump: string[] = []
  const last = frames.at(-1)!
  for (const [id, [end]] of Object.entries(last)) {
    if (except.includes(id)) continue
    const path = frames.flatMap((frame) => frame[id]?.slice(0, 1) ?? [])
    const total = distance(path[0]!, end!)
    for (let at = 1; at < path.length; at++) {
      const step = distance(path[at - 1]!, path[at]!)
      if (distance(path[at]!, end!) > distance(path[at - 1]!, end!) + 2) back.push(id)
      if (step > 40 && step > total * 0.75) jump.push(id)
    }
  }
  return { back: [...new Set(back)], jump: [...new Set(jump)] }
}

async function scenarios(page: Page): Promise<void> {
  const moved = async (id: string, target: string): Promise<Recording> => {
    await record(page)
    await page.dragAndDrop(card(id), card(target), { targetPosition: { x: 20, y: 10 } })
    return read(page)
  }
  /** After the drop the card shows at its new place alone, and no neighbour jumps. */
  const landed = (id: string, { frames, dropAt }: Recording): void => {
    expect(dropAt).toBeGreaterThanOrEqual(0)
    const after = frames.slice(dropAt + 1)
    const end = frames.at(-1)![id]![0]!
    const stray = after
      .flatMap((frame) => frame[id] ?? [])
      .filter((place) => place.shown > 0.5 && distance(place, end) > 2)
    expect(stray).toEqual([])
    expect(twice(after)).toEqual([])
    expect(faults(after, [id])).toEqual({ back: [], jump: [] })
  }

  // Into another column.
  landed('a1', await moved('a1', 'b1'))
  expect(await columnOf(page, 'a1')).toBe('doing')

  // Undo: every card goes back to its place, by sliding.
  await record(page)
  await page.click('#undo')
  const undone = await read(page)
  expect(await columnOf(page, 'a1')).toBe('todo')
  expect(twice(undone.frames)).toEqual([])
  expect(faults(undone.frames)).toEqual({ back: [], jump: [] })

  // Within its own column.
  landed('a1', await moved('a1', 'a4'))

  // Near the bottom edge of the window of a column, which scrolls under the drag.
  const list = page.locator('[data-column="todo"] [data-slot="virtual-list"]')
  const box = (await list.boundingBox())!
  const from = (await page.locator(card('a0')).boundingBox())!
  await record(page)
  await page.mouse.move(from.x + 40, from.y + 20)
  await page.mouse.down()
  await page.mouse.move(from.x + 60, from.y + 60, { steps: 4 })
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 12, { steps: 8 })
  await page.waitForFunction(
    () =>
      document.querySelector('[data-column="todo"] [data-slot="virtual-list"]')!.scrollTop > 150,
  )
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 60, { steps: 2 })
  await page.waitForTimeout(200)
  await page.mouse.up()
  const scrolled = await read(page)
  const after = scrolled.frames.slice(scrolled.dropAt + 1)
  expect(twice(after)).toEqual([])
  expect(faults(after, ['a0'])).toEqual({ back: [], jump: [] })

  // A rename changes no card's place.
  await list.evaluate((el) => (el.scrollTop = 0))
  await page.waitForTimeout(200)
  await page.locator(card('a2')).locator('[data-slot="kanban-menu"]').focus()
  await record(page)
  await page.keyboard.press('F2')
  await page.waitForSelector('[data-slot="kanban-title-field"]')
  await page.keyboard.type('Renamed')
  await page.keyboard.press('Enter')
  const renamed = await read(page)
  expect(await page.locator(card('a2')).innerText()).toContain('Renamed')
  const start = renamed.frames[0]!
  const shifted = renamed.frames.flatMap((frame) =>
    Object.entries(frame)
      .filter(([id, [place]]) => start[id] && distance(start[id][0]!, place!) > 1)
      .map(([id]) => id),
  )
  expect([...new Set(shifted)]).toEqual([])
}

layout('Board motion', () => {
  let url = ''
  let chromium: Browser
  let webkit: Browser

  beforeAll(async () => {
    const html = await compileFixtureDocument({
      name: 'board-motion',
      entry: join(FIXTURE_DIR, 'board-motion-fixture.tsx'),
      css: join(FIXTURE_DIR, 'board-motion.css'),
      define: DEFINE_PROCESS_ENV,
    })
    const page = await openDocument(html, DESKTOP_1440, {
      reducedMotion: 'no-preference',
      pointer: 'fine',
    })
    url = page.raw.url()
    chromium = page.raw.context().browser()!
    webkit = await launchWebkit()
  }, 120_000)

  afterAll(async () => {
    await webkit?.close()
  })

  for (const engine of ['Chromium', 'WebKit'] as const) {
    for (const delay of [0, 30, 150]) {
      test(`no card jumps on a ${delay} ms answer (${engine})`, async () => {
        const context = await (engine === 'WebKit' ? webkit : chromium).newContext({
          viewport: { width: 1440, height: 900 },
        })
        try {
          const page = await context.newPage()
          page.setDefaultTimeout(5000)
          await page.goto(`${url.split('?')[0]}?delay=${delay}`)
          await page.waitForSelector(card('a0'))
          await scenarios(page)
        } finally {
          await context.close()
        }
      }, 60_000)
    }
  }
})
