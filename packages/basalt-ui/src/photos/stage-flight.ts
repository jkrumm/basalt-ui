/**
 * The picture of a photo stage flying out of a thumbnail and back, by transform, on the spring of
 * `stage-view.ts`. Internal to `PhotoStage`.
 */
import { LONGEST_FRAME_MS } from './stage-motion'
import { flightAtRest, flightStep } from './stage-view'
import type { StageFlightState, StageFrame } from './stage-view'

export type StageFlight = {
  /** Flies `picture` from `from` to the place it is laid out at. */
  open(picture: HTMLElement, from: StageFrame): void
  /** Flies it to `to`, turning an opening flight round, and resolves at rest. */
  close(picture: HTMLElement, to: StageFrame): Promise<void>
  /** The promise of `close` once it was called, else `null`. */
  closing(): Promise<void> | null
  /** Ends an opening flight at the laid out place; a closing one goes on. */
  end(): void
  /** Ends any flight and resolves a `close`. */
  dispose(): void
}

const STILL: StageFrame = { x: 0, y: 0, width: 0, height: 0 }

type Run = {
  readonly picture: HTMLElement
  state: StageFlightState
  /** `null` while opening: the laid out place, read on every frame. */
  to: StageFrame | null
  /** The time of the last frame, `null` before the first. */
  last: number | null
  frame: number
}

/** A hidden or detached element measures as an empty box, which is no place to fly from or to. */
const isEmpty = ({ width, height }: StageFrame): boolean => !(width > 0 && height > 0)

/** The box the picture is laid out in, from the styles React wrote, which a transform does not move. */
function laidOut(picture: HTMLElement): StageFrame {
  const cell = (picture.parentElement as HTMLElement).getBoundingClientRect()
  const { left, top, width, height } = picture.style
  return {
    x: cell.x + Number.parseFloat(left),
    y: cell.y + Number.parseFloat(top),
    width: Number.parseFloat(width),
    height: Number.parseFloat(height),
  }
}

/** The frame and the stage clip the picture; a flight leaves both. */
function clip(picture: HTMLElement, on: boolean): void {
  const overflow = on ? '' : 'visible'
  for (const node of [
    picture.parentElement,
    picture.closest<HTMLElement>('[data-slot="photo-stage"]'),
  ])
    if (node !== null) node.style.overflow = overflow
}

function draw({ picture, state: { box } }: Run): void {
  const home = laidOut(picture)
  if (home.width <= 0 || home.height <= 0) return
  picture.style.transform = `translate(${box.x - home.x}px, ${box.y - home.y}px) scale(${box.width / home.width}, ${box.height / home.height})`
}

export function createStageFlight(): StageFlight {
  let run: Run | null = null
  let closing: Promise<void> | null = null
  let resolve: (() => void) | null = null

  /** Stops at the goal: the laid out place after opening, the thumbnail after closing. */
  const land = (): void => {
    if (run === null) return
    const { picture, to } = run
    cancelAnimationFrame(run.frame)
    document.removeEventListener('visibilitychange', onHidden)
    if (to === null) {
      picture.style.transform = ''
      clip(picture, true)
    } else {
      run.state = { box: to, speed: STILL }
      draw(run)
    }
    run = null
    resolve?.()
    resolve = null
  }
  const onHidden = (): void => {
    if (document.hidden) land()
  }

  const tick = (now: number): void => {
    if (run === null) return
    const passed = run.last === null ? 0 : Math.min(LONGEST_FRAME_MS, Math.max(0, now - run.last))
    run.last = now
    const to = run.to ?? laidOut(run.picture)
    run.state = flightStep(run.state, to, passed / 1000)
    if (flightAtRest(run.state, to)) {
      land()
      return
    }
    draw(run)
    run.frame = requestAnimationFrame(tick)
  }

  const start = (picture: HTMLElement, box: StageFrame, to: StageFrame | null): void => {
    run = { picture, state: { box, speed: STILL }, to, last: null, frame: 0 }
    clip(picture, false)
    draw(run)
    document.addEventListener('visibilitychange', onHidden)
    run.frame = requestAnimationFrame(tick)
  }

  return {
    open(picture, from) {
      if (document.hidden || closing !== null || isEmpty(from)) return
      land()
      start(picture, from, null)
    },
    close(picture, to) {
      if (closing !== null) return closing
      if (isEmpty(to)) return Promise.resolve()
      closing = new Promise((done) => {
        resolve = done
      })
      const promise = closing
      if (run === null) start(picture, laidOut(picture), to)
      else run.to = to
      if (document.hidden) land()
      return promise
    },
    closing: () => closing,
    end() {
      if (run !== null && run.to === null) land()
    },
    dispose() {
      land()
      closing = null
    },
  }
}
