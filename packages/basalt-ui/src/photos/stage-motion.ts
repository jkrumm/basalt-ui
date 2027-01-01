/**
 * The click-and-key half of a photo stage's zoom: fit to 1:1 and back as a tween that any input can
 * take over, on the controller of `stage-view.ts`. Internal to `PhotoStage`.
 */
import { MOTION_DURATION_MS, MOTION_EASE_STANDARD } from '../tokens/motion'
import { createStageView } from './stage-view'
import type { StageContext, StagePoint, StageViewController, StageViewState } from './stage-view'

export type StageGoal = 'fit' | 'actual'

/** A point of a picture, in fractions of its width and height. */
export type StageMiddle = { readonly x: number; readonly y: number }

export type StageMotion = {
  readonly view: StageViewController
  setContext(context: StageContext): void
  /**
   * Zooms to `goal` from wherever the picture is now, `point` staying in place; at once when `still`.
   * Going to `actual`, `middle` (a point of the picture, in fractions of it) ends in the middle of its
   * frame instead, as far as a pan reaches.
   */
  go(goal: StageGoal, still: boolean, point?: StagePoint, middle?: StageMiddle): void
  /** Whether the picture is at fit or on its way there. */
  atFit(): boolean
  /** The scale a zoom under way ends at, else the present one. */
  goalScale(): number
  /** Leaves the picture where a zoom under way has brought it: a wheel, a pinch or a drag takes over. */
  hold(): void
  /** Ends a zoom under way at its goal. */
  settle(): void
}

const CENTRE: StagePoint = { px: 0, py: 0 }
/** The most one frame advances the clock: a late frame slows the zoom down, never makes it jump. */
export const LONGEST_FRAME_MS = 20

const [X1, Y1, X2, Y2] = MOTION_EASE_STANDARD
const bezier = (t: number, a: number, b: number): number =>
  3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3

/** `MOTION_EASE_STANDARD` as a function of time, 0 to 1. */
function ease(time: number): number {
  let low = 0
  let high = 1
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2
    if (bezier(middle, X1, X2) < time) low = middle
    else high = middle
  }
  return bezier((low + high) / 2, Y1, Y2)
}

type Flight = {
  readonly goal: StageGoal
  readonly from: StageViewState
  readonly to: StageViewState
  elapsed: number
  last: number
  frame: number
}

export function createStageMotion(): StageMotion {
  const view = createStageView()
  let context: StageContext | null = null
  let flight: Flight | null = null

  const place = (to: StageViewState): void => {
    view.zoomAbout(to.scale / view.live().scale, CENTRE)
    const { ox, oy } = view.live()
    view.panBy(to.ox - ox, to.oy - oy)
  }

  const hold = (): void => {
    if (flight !== null) cancelAnimationFrame(flight.frame)
    flight = null
  }

  const land = (goal: StageGoal, to: StageViewState): void => {
    hold()
    place(to)
    if (goal === 'fit') view.fit()
    else view.actual()
  }

  const settle = (): void => {
    if (flight !== null) land(flight.goal, flight.to)
  }

  /** Where `goal` leaves the picture, worked out on a second controller so its pan limits hold. */
  const viewAt = (goal: StageGoal, point: StagePoint, middle?: StageMiddle): StageViewState => {
    if (goal === 'fit' || context === null) return { scale: 1, ox: 0, oy: 0 }
    const { scale, ox, oy } = view.live()
    const end = createStageView()
    end.setContext(context)
    end.zoomAbout(scale, CENTRE)
    end.panBy(ox, oy)
    end.zoomAbout(context.oneToOne / scale, point)
    if (middle) end.centreOn(middle.x, middle.y)
    return end.live()
  }

  const tick = (now: number): void => {
    if (flight === null) return
    const { from, to } = flight
    flight.elapsed += Math.min(LONGEST_FRAME_MS, Math.max(0, now - flight.last))
    flight.last = now
    if (flight.elapsed >= MOTION_DURATION_MS.base) {
      settle()
      return
    }
    const done = ease(flight.elapsed / MOTION_DURATION_MS.base)
    const between = (a: number, b: number): number => a + (b - a) * done
    place({
      scale: between(from.scale, to.scale),
      ox: between(from.ox, to.ox),
      oy: between(from.oy, to.oy),
    })
    flight.frame = requestAnimationFrame(tick)
  }

  return {
    view,
    setContext(next) {
      settle()
      context = next
      view.setContext(next)
    },
    go(goal, still, point = CENTRE, middle) {
      // A new `middle` turns a zoom under way towards it.
      if (flight?.goal === goal && !still && middle === undefined) return
      hold()
      const from = view.live()
      const to = viewAt(goal, point, middle)
      if (still || (from.scale === to.scale && from.ox === to.ox && from.oy === to.oy)) {
        land(goal, to)
        return
      }
      flight = {
        goal,
        from,
        to,
        elapsed: 0,
        last: performance.now(),
        frame: requestAnimationFrame(tick),
      }
    },
    atFit: () => (flight === null ? view.live().scale === 1 : flight.goal === 'fit'),
    goalScale: () => (flight === null ? view.live().scale : flight.to.scale),
    hold,
    settle,
  }
}
