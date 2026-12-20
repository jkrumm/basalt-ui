/**
 * `--film`: what a still cannot show. A selling route with motion on, shot at fixed times of its load animations
 * and at fixed scroll positions, so a reviewer sees a page move.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { PwPage } from './playwright'
import type { FilmAnimation, FilmFrame, FilmLive, FilmRoute } from './types'
import { PICTURE } from './words'

const TIMES_MS = [0, 150, 300, 600, 900, 1500]
const SCROLLS_PX = [450, 900, 1350, 1800]
/** What a scroll position gets before its first shot, and between the two that must differ to count as motion. */
const SCROLL_SETTLE_MS = 300
const PAIR_GAP_MS = 600
/** The change of a scroll-linked animation's progress between two positions that counts as motion. */
const LINKED_STEP = 0.1
const SHOT_TIMEOUT_MS = 15_000
/** The live window: the first tagged picture shot at these times of the wall clock from the load. */
const LIVE_TIMES_MS = [0, 1000, 2500, 5000]

type Film = {
  /** The load animations on the document's clock, and whether the page itself had paused each. */
  held: { animation: Animation; paused: boolean }[]
  /** Every animation listed so far; its index names it across reads. */
  seen: Animation[]
}
type FilmWindow = { __basaltFilm: Film }
type Clip = { x: number; y: number; width: number; height: number }
type ShiftEntry = {
  value: number
  startTime: number
  hadRecentInput: boolean
  sources?: { node: Node | null }[]
}
type InPageShift = { at: number; value: number; hadRecentInput: boolean; node: string }
type ShiftWindow = { __basaltShifts: InPageShift[] }

type Reading = {
  /** The animations not read before. */
  added: FilmAnimation[]
  /** `[index, progress]` of each scroll- or view-timeline animation. */
  linked: [number, number][]
}

/** Runs in the page: pauses every animation on the document's clock at once; a scroll timeline has no time to seek. */
export function pauseInPage(): void {
  const held = document
    .getAnimations()
    .filter((animation) => animation.timeline === document.timeline)
    .map((animation) => ({ animation, paused: animation.playState === 'paused' }))
  for (const { animation } of held) animation.pause()
  ;(window as unknown as FilmWindow).__basaltFilm = { held, seen: [] }
}

/** Runs in the page: puts every held animation at `time` ms. */
export function seekInPage(time: number): void {
  for (const { animation } of (window as unknown as FilmWindow).__basaltFilm.held)
    animation.currentTime = time
}

/** Runs in the page: lets the held animations run on. One past its end is finished, since `play()` would replay it. */
export function resumeInPage(): void {
  for (const { animation, paused } of (window as unknown as FilmWindow).__basaltFilm.held) {
    if (paused) continue
    const end = animation.effect?.getComputedTiming().endTime
    if (typeof end === 'number' && Number(animation.currentTime) >= end) animation.finish()
    else animation.play()
  }
}

/** Runs in the page: the animations there now. */
export function readAnimationsInPage(): Reading {
  const { seen } = (window as unknown as FilmWindow).__basaltFilm
  const out: Reading = { added: [], linked: [] }
  for (const animation of document.getAnimations()) {
    const timing = animation.effect?.getComputedTiming()
    let index = seen.indexOf(animation)
    if (index < 0) {
      index = seen.push(animation) - 1
      const css = animation instanceof CSSAnimation
      const transition = animation instanceof CSSTransition
      out.added.push({
        name: css
          ? animation.animationName
          : transition
            ? animation.transitionProperty
            : animation.id,
        kind: css ? 'css-animation' : transition ? 'css-transition' : 'other',
        delay: Number(timing?.delay ?? 0),
        duration: typeof timing?.duration === 'number' ? timing.duration : 0,
      })
    }
    if (typeof ScrollTimeline === 'function' && animation.timeline instanceof ScrollTimeline)
      out.linked.push([index, Number(timing?.progress ?? 0)])
  }
  return out
}

/** Runs in the page: jumps there, past any smooth scrolling. */
export function scrollInPage(top: number): void {
  window.scrollTo({ top, behavior: 'instant' })
}

/** Runs in the page: records every layout shift from the load on, the buffered ones too, with the element it moved. */
export function recordShiftsInPage(): void {
  const shifts: InPageShift[] = []
  ;(window as unknown as ShiftWindow).__basaltShifts = shifts
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as unknown as ShiftEntry[]) {
      const el = entry.sources?.[0]?.node
      const slot = el instanceof Element ? el.getAttribute('data-slot') : null
      const node =
        el instanceof Element
          ? el.tagName.toLowerCase() +
            (el.id ? '#' + el.id : slot ? '[data-slot="' + slot + '"]' : '')
          : 'unknown'
      shifts.push({
        at: Math.round(entry.startTime),
        value: entry.value,
        hadRecentInput: entry.hadRecentInput,
        node,
      })
    }
  }).observe({ type: 'layout-shift', buffered: true })
}

/** Runs in the page: the layout shifts with no recent input so far, which the shift score counts. */
export function readShiftsInPage(): { at: number; value: number; node: string }[] {
  return (window as unknown as ShiftWindow).__basaltShifts
    .filter((shift) => !shift.hadRecentInput)
    .map(({ at, value, node }) => ({ at, value, node }))
}

/** Runs in the page: the first tagged picture, outermost, whose box meets the first screen, clipped to it; null when none. */
export function locatePictureInPage(selector: string): { name: string; clip: Clip } | null {
  const screen = { width: window.innerWidth, height: window.innerHeight }
  for (const el of Array.from(document.querySelectorAll(selector))) {
    if (el.parentElement?.closest(selector) || !el.checkVisibility()) continue
    const box = el.getBoundingClientRect()
    const x = Math.max(box.left, 0)
    const y = Math.max(box.top, 0)
    const width = Math.min(box.right, screen.width) - x
    const height = Math.min(box.bottom, screen.height) - y
    if (width <= 0 || height <= 0) continue
    const slot = el.getAttribute('data-slot')
    const name =
      el.tagName.toLowerCase() + (el.id ? '#' + el.id : slot ? '[data-slot="' + slot + '"]' : '')
    return { name, clip: { x, y, width, height } }
  }
  return null
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/**
 * Films `url` on a page whose context has motion on. The frames go to `dir` as `<stem>__t0000.png` and
 * `<stem>__y0450a.png` / `…b.png`; `digest` hashes a file's bytes, so equal frames read equal.
 */
export async function filmRoute(
  page: PwPage,
  {
    route,
    url,
    dir,
    stem,
    digest,
  }: {
    route: string
    url: string
    dir: string
    stem: string
    digest: (bytes: Buffer) => string
  },
): Promise<FilmRoute> {
  mkdirSync(dir, { recursive: true })
  await page.goto(url, { waitUntil: 'load' })
  await page.evaluate(pauseInPage, undefined)
  await page.mouse.move(-1, -1)
  await page.evaluate('document.fonts.ready.then(() => undefined)')

  const shoot = async (name: string, clip?: Clip): Promise<{ file: string; hash: string }> => {
    const file = `${stem}__${name}.png`
    const path = join(dir, file)
    // `allow`: `disabled` fast-forwards a finite animation to its end, which hides the motion.
    await page.screenshot({
      path,
      animations: 'allow',
      caret: 'hide',
      timeout: SHOT_TIMEOUT_MS,
      ...(clip && { clip }),
    })
    return { file: `film/${file}`, hash: digest(readFileSync(path)) }
  }

  const animations: FilmAnimation[] = []
  const progress = new Map<number, number>()
  /** Whether any scroll-linked animation moved since the last read. */
  const read = async (): Promise<boolean> => {
    const { added, linked } = await page.evaluate(readAnimationsInPage, undefined)
    animations.push(...added)
    let moved = false
    for (const [index, now] of linked) {
      if (Math.abs(now - (progress.get(index) ?? 0)) >= LINKED_STEP) moved = true
      progress.set(index, now)
    }
    return moved
  }
  await read() // the top of the page: what the first position is compared with

  const frames: FilmFrame[] = []
  for (const at of TIMES_MS) {
    await page.evaluate(seekInPage, at)
    frames.push({ kind: 'time', at, ...(await shoot(`t${String(at).padStart(4, '0')}`)) })
  }
  const timeFramesDistinct = new Set(frames.map((f) => f.hash)).size

  await page.evaluate(resumeInPage, undefined)
  let scrollFramesMoved = 0
  let scrollLinkedMoved = 0
  for (const at of SCROLLS_PX) {
    await page.evaluate(scrollInPage, at)
    await sleep(SCROLL_SETTLE_MS)
    if (await read()) scrollLinkedMoved++
    const name = `y${String(at).padStart(4, '0')}`
    const first = await shoot(`${name}a`)
    await sleep(PAIR_GAP_MS)
    const second = await shoot(`${name}b`)
    const moved = first.hash !== second.hash
    if (moved) scrollFramesMoved++
    frames.push({ kind: 'scroll', at, ...first, fileB: second.file, hashB: second.hash, moved })
  }

  // The live window: the page loaded again with its animations running in real time. The first picture on the first
  // screen is shot at fixed times from this load, and every layout shift with no input is read over the same seconds.
  await page.goto(url, { waitUntil: 'load' })
  await page.mouse.move(-1, -1)
  await page.evaluate(recordShiftsInPage, undefined)
  const picture = await page.evaluate(locatePictureInPage, PICTURE)
  const loadedAt = Date.now()
  const live: FilmLive = { picture: picture?.name ?? null, frames: [], jumps: [] }
  for (const at of LIVE_TIMES_MS) {
    await sleep(Math.max(0, loadedAt + at - Date.now()))
    if (picture) live.frames.push({ at, ...(await shoot('live' + at, picture.clip)) })
  }
  live.jumps = await page.evaluate(readShiftsInPage, undefined)

  return {
    route,
    frames,
    animations,
    timeFramesDistinct,
    scrollFramesMoved,
    scrollLinkedMoved,
    live,
  }
}
