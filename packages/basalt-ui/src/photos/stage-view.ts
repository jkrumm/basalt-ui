/**
 * The zoom arithmetic of a photo stage: one view (scale and pan) shared by every frame on it, held
 * outside React so it composes faster than React commits. The flight of a picture from and to a
 * thumbnail is here too. No DOM and no React.
 */
import { MOTION_SPRING } from '../tokens/motion'

/** The width and height of a box, in CSS pixels. */
export type StageSize = { readonly width: number; readonly height: number }

/**
 * What every frame shows. `scale` 1 is fit; `ox` and `oy` move the picture from the centre of its
 * frame, as fractions of that frame's fitted rect.
 */
export type StageViewState = { readonly scale: number; readonly ox: number; readonly oy: number }

export type StageContext = {
  /** Width over height of each frame's photo. */
  readonly aspects: readonly number[]
  /** The box one frame is clipped to (`layoutFrames().cell`). */
  readonly cell: StageSize
  /** The scale at which one pixel of the original is one device pixel (`oneToOneScale`). */
  readonly oneToOne: number
}

/** A point in a frame, measured from its centre in fractions of its fitted rect. */
export type StagePoint = { readonly px: number; readonly py: number }

export type StageViewController = {
  /** The view as of the last mutation; the same object until it changes. */
  live(): StageViewState
  /** Calls `listener` after each change. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void
  setContext(context: StageContext): void
  /** Multiplies the scale by `factor`, the picture under `point` staying there. */
  zoomAbout(factor: number, point: StagePoint): void
  /** Moves the picture by fractions of the fitted rect. */
  panBy(dx: number, dy: number): void
  fit(): void
  /** Shows the pictures at `oneToOne`, and follows it through resizes until the next gesture. */
  actual(): void
  /** `actual()` from fit, `fit()` from anywhere else. */
  toggle(): void
  /** Centres the pictures at the present scale. */
  resetPan(): void
  /**
   * Brings a point of the picture, in fractions of its width and height, to the middle of its frame,
   * as far as a pan reaches. At fit nothing moves.
   */
  centreOn(x: number, y: number): void
}

export type StageFrame = StageSize & { readonly x: number; readonly y: number }

export type StageFrames = {
  readonly columns: number
  /** The box every frame is clipped to. */
  readonly cell: StageSize
  /** Where each photo sits at fit, one per photo, from the top left of the stage. */
  readonly frames: readonly StageFrame[]
}

const FRAME_GAP = 4

const usableAspect = (aspect: number): number =>
  Number.isFinite(aspect) && aspect > 0 ? aspect : 1.5

function fitted(aspect: number, cell: StageSize): StageSize {
  const ratio = usableAspect(aspect)
  return cell.width / ratio <= cell.height
    ? { width: cell.width, height: cell.width / ratio }
    : { width: cell.height * ratio, height: cell.height }
}

/**
 * How far the pictures may move on each axis: the least any frame allows, so none shows past its edge.
 */
function panLimit(scale: number, { aspects, cell }: StageContext): { x: number; y: number } {
  let x = (scale - 1) / 2
  let y = x
  if (cell.width <= 0 || cell.height <= 0) return { x, y }
  for (const aspect of aspects) {
    const rect = fitted(aspect, cell)
    x = Math.min(x, (scale - cell.width / rect.width) / 2)
    y = Math.min(y, (scale - cell.height / rect.height) / 2)
  }
  return { x: Math.max(0, x), y: Math.max(0, y) }
}

const within = (value: number, limit: number): number => Math.min(limit, Math.max(-limit, value))

/**
 * The controller of one stage's zoom and pan. Every mutation starts from `live()`, so six wheel
 * events in one task zoom six notches. A stage renders from it with `useSyncExternalStore` or writes
 * styles from `subscribe`.
 *
 * @useWhen a viewer zooms and pans one photo, or several side by side in step, from wheel, drag and keys.
 * @neverWhen the browser's own pinch zoom of one picture is enough (`Lightbox`).
 * @instead layoutFrames
 *
 * @example
 * const view = createStageView()
 * view.setContext({ aspects, cell, oneToOne })
 * view.zoomAbout(wheelFactor(event), { px, py })
 */
export function createStageView(): StageViewController {
  let context: StageContext = { aspects: [], cell: { width: 0, height: 0 }, oneToOne: 1 }
  let view: StageViewState = { scale: 1, ox: 0, oy: 0 }
  let following = false
  const listeners = new Set<() => void>()

  const commit = (scale: number, ox: number, oy: number): void => {
    const max = Math.max(1, context.oneToOne * 1.5)
    const next = Math.min(max, Math.max(1, Number.isFinite(scale) ? scale : view.scale))
    const limit = panLimit(next, context)
    // `+ 0` turns a clamped -0 into 0.
    const x = within(ox, limit.x) + 0
    const y = within(oy, limit.y) + 0
    if (next === view.scale && x === view.ox && y === view.oy) return
    view = { scale: next, ox: x, oy: y }
    for (const listener of listeners) listener()
  }

  /** The offsets that keep `point` over the same spot of the picture at `scale`. */
  const zoomTo = (scale: number, { px, py }: StagePoint): void => {
    const next = Math.min(Math.max(1, context.oneToOne * 1.5), Math.max(1, scale))
    const by = next / view.scale
    commit(next, px - (px - view.ox) * by, py - (py - view.oy) * by)
  }

  const fit = (): void => {
    following = false
    commit(1, 0, 0)
  }
  const actual = (): void => {
    following = true
    zoomTo(context.oneToOne, { px: 0, py: 0 })
  }

  return {
    live: () => view,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setContext(next) {
      context = next
      if (following) zoomTo(next.oneToOne, { px: 0, py: 0 })
      else commit(view.scale, view.ox, view.oy)
    },
    zoomAbout(factor, point) {
      following = false
      if (Number.isFinite(factor) && factor > 0) zoomTo(view.scale * factor, point)
    },
    panBy(dx, dy) {
      following = false
      commit(view.scale, view.ox + dx, view.oy + dy)
    },
    fit,
    actual,
    toggle() {
      if (view.scale > 1) fit()
      else actual()
    },
    resetPan() {
      commit(view.scale, 0, 0)
    },
    centreOn(x, y) {
      if (Number.isFinite(x) && Number.isFinite(y))
        commit(view.scale, (0.5 - x) * view.scale, (0.5 - y) * view.scale)
    },
  }
}

/**
 * The zoom factor of one wheel event: a notch of 100 px up is about 1.16. Firefox counts lines
 * (`deltaMode` 1), 16 px each.
 *
 * @useWhen a wheel event zooms a stage.
 * @neverWhen the wheel scrolls.
 * @instead createStageView
 *
 * @example
 * view.zoomAbout(wheelFactor(event), point)
 */
export function wheelFactor(event: {
  readonly deltaY: number
  readonly deltaMode: number
}): number {
  const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
  return 2 ** (-pixels * 0.0022)
}

/**
 * The scale over fit at which one pixel of the original is one device pixel, at least 1.
 *
 * @useWhen a stage offers 100 % and bounds its zoom by the original's resolution.
 * @neverWhen the zoom is bounded by a fixed factor.
 * @instead createStageView
 *
 * @example
 * const oneToOne = oneToOneScale(6000, Math.max(frame.width, frame.height), devicePixelRatio)
 */
export function oneToOneScale(
  originalLongEdge: number,
  fittedLongEdge: number,
  dpr: number,
): number {
  const scale = originalLongEdge / (fittedLongEdge * dpr)
  return Number.isFinite(scale) ? Math.max(1, scale) : 1
}

/**
 * Where `count` photos of one shape sit side by side on a stage: the column count that draws them
 * largest (the fewest columns on a tie), 4 px apart, each fitted and centred in its cell.
 *
 * @useWhen a stage compares several photos at once.
 * @neverWhen photos scroll in a grid (`layoutRows`).
 * @instead layoutRows
 *
 * @example
 * const { cell, frames } = layoutFrames(4, { width: 1600, height: 900 }, 1.5)
 */
export function layoutFrames(count: number, size: StageSize, aspect: number): StageFrames {
  const cellFor = (columns: number): StageSize => {
    const rows = Math.ceil(count / columns)
    return {
      width: Math.max(0, (size.width - FRAME_GAP * (columns - 1)) / columns),
      height: Math.max(0, (size.height - FRAME_GAP * (rows - 1)) / rows),
    }
  }
  let columns = 1
  let cell = count > 0 ? cellFor(1) : { width: size.width, height: size.height }
  for (let next = 2; next <= count; next++) {
    const candidate = cellFor(next)
    if (fitted(aspect, candidate).width > fitted(aspect, cell).width) {
      columns = next
      cell = candidate
    }
  }
  const rect = fitted(aspect, cell)
  const frames = Array.from({ length: Math.max(0, count) }, (_, i) => ({
    x: (i % columns) * (cell.width + FRAME_GAP) + (cell.width - rect.width) / 2,
    y: Math.floor(i / columns) * (cell.height + FRAME_GAP) + (cell.height - rect.height) / 2,
    width: rect.width,
    height: rect.height,
  }))
  return { columns, cell, frames }
}

/** Where a flying picture is, in viewport pixels, and how fast each of its four values moves, per second. */
export type StageFlightState = { readonly box: StageFrame; readonly speed: StageFrame }

/** The angular frequency of `MOTION_SPRING.standard`, as `motion` reads its visual duration. */
const FLIGHT_RATE = (2 * Math.PI) / (MOTION_SPRING.standard.visualDuration * 1.2)

/**
 * The flight `seconds` later on a critically damped spring towards `to`. It starts from the place and
 * the speed it is given, so a new `to` turns the flight round with no jump of either.
 */
export function flightStep(
  { box, speed }: StageFlightState,
  to: StageFrame,
  seconds: number,
): StageFlightState {
  const decay = Math.exp(-FLIGHT_RATE * seconds)
  const axis = (key: keyof StageFrame): readonly [at: number, speed: number] => {
    const off = box[key] - to[key]
    const pull = speed[key] + FLIGHT_RATE * off
    return [
      to[key] + (off + pull * seconds) * decay,
      (speed[key] - FLIGHT_RATE * pull * seconds) * decay,
    ]
  }
  const [x, y, width, height] = [axis('x'), axis('y'), axis('width'), axis('height')]
  return {
    box: { x: x[0], y: y[0], width: width[0], height: height[0] },
    speed: { x: x[1], y: y[1], width: width[1], height: height[1] },
  }
}

/** Whether a flight towards `to` has arrived: within a pixel and all but still. */
export function flightAtRest({ box, speed }: StageFlightState, to: StageFrame): boolean {
  const keys = ['x', 'y', 'width', 'height'] as const
  return keys.every((key) => Math.abs(box[key] - to[key]) < 1 && Math.abs(speed[key]) < 20)
}
