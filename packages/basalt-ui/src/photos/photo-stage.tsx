import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent, PointerEvent, ReactElement, ReactNode, Ref, RefObject } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { prefersStill } from '../common/motion-still'
import { cn } from '../core/cn'
import { isTextField } from '../core/keyboard'
import { common } from '../core/messages/common'
import { photos } from '../core/messages/photos'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import type { GridPhoto } from './layout'
import { isRtl } from './photo-strip'
import { createStageFlight } from './stage-flight'
import { createStageMotion } from './stage-motion'
import type { StageGoal, StageMiddle, StageMotion } from './stage-motion'
import { layoutFrames, oneToOneScale, wheelFactor } from './stage-view'
import type { StageFrame, StagePoint, StageSize } from './stage-view'

const STEPS: readonly number[] = [1280, 2048, 2880]
const PLACEHOLDER_PX = 320
/** How many of `near` are kept decoded. */
const NEAR = 4
/** Steps closer together than this load the smallest size only. */
const FAST_MS = 120
/** Pixels a press may move and still be a click. */
const CLICK = 3
/** A larger wheel delta with Ctrl held is a mouse notch, not a pinch. */
const PINCH_DELTA = 50
/** A pinch reports a hundredth of the zoom per pixel, a wheel far less (`wheelFactor`). */
const PINCH_GAIN = 6.5

export type PhotoOriginal = {
  readonly src: string
  readonly width: number
  readonly height: number
}

/** The picture now shown and its box in the viewport, zoom and pan included. */
export type PhotoStageFrame = { readonly box: DOMRect; readonly image: HTMLImageElement }

export type PhotoStageControl = {
  fit(): void
  /** One pixel of the original on one device pixel, the `focus` point of the current photo in the middle. */
  actual(): void
  /** `actual()` from fit, `fit()` from anywhere else. */
  toggle(): void
  /**
   * Flies the current picture to `closeTo(current)` and resolves at rest; the app then removes the
   * stage. It turns an opening flight round where it is. Without `openFrom`, without a box, on a
   * zoomed stage or under reduced motion it resolves at once. Further calls return the same promise,
   * and from the first one the stage takes no input.
   */
  close(): Promise<void>
  /** The current picture, for a part that draws over it; `null` until one has loaded. */
  frame(): PhotoStageFrame | null
}

export type PhotoStageProps = {
  /** One photo is a viewer, two to four are compared side by side. None renders nothing. */
  frames: readonly GridPhoto[]
  /** The id of the current photo, one of `frames`. */
  current: string
  /** A click or an arrow key in compare chose another of `frames`. */
  onCurrentChange(id: string): void
  /** The ids to keep ready, nearest first; the first four are loaded and decoded. */
  near: readonly string[]
  /** The picture of a photo, at least `px` device pixels on its long edge. */
  src(id: string, px: number): string
  /** The sizes `src` is asked for, ascending; 1280, 2048 and 2880 by default. */
  steps?: readonly number[]
  /** The small picture shown until a larger one is decoded; `src(id, 320)` by default. */
  placeholder?(id: string): string
  /** The full file, asked for only when zoomed past the largest step. */
  original?(id: string): PhotoOriginal
  control?: Ref<PhotoStageControl>
  /** Drawn over a visible photo's place at fit; it does not zoom. A control in it sets `pointer-events-auto`. */
  overlay?(id: string): ReactNode
  /** An arrow key with one photo on the stage: 1 is the next, -1 the previous. */
  onStep?(delta: 1 | -1): void
  /**
   * The box in viewport pixels the current picture flies out of when the stage mounts, the shape of
   * the photo: a thumbnail's picture. Read once; everything else of the stage stands at once.
   */
  openFrom?: StageFrame
  /** The box `control.close()` flies a photo back to, `null` when it has none on the screen. */
  closeTo?(id: string): StageFrame | null
  /**
   * With one photo on the stage, a step keeps the zoom and shows the same relative point, and the
   * originals of the first two of `near` are decoded ahead while zoomed.
   */
  keepZoom?: boolean
  /**
   * The point of a photo, in fractions of the picture, that `control.actual()`, `control.toggle()` and
   * a `keepZoom` step bring to the middle, as far as a pan reaches. Without one, `control` zooms about
   * the middle. A click zooms to the clicked point.
   */
  focus?(id: string): { readonly x: number; readonly y: number } | null
}

const onResize = (listener: () => void): (() => void) => {
  window.addEventListener('resize', listener)
  return () => window.removeEventListener('resize', listener)
}
const deviceRatio = (): number => window.devicePixelRatio || 1

/** One pixel of slack: a fitted edge of 2880.0001 is a 2880 one. */
const stepFor = (steps: readonly number[], px: number): number =>
  steps.find((step) => step >= px - 1) ?? steps.at(-1) ?? PLACEHOLDER_PX

const longEdge = (size: StageSize): number => Math.max(size.width, size.height)

/** Where a photo sits at fit in a box of its own. */
const fitIn = (cell: StageSize, ratio: number): StageFrame =>
  layoutFrames(1, cell, ratio).frames[0] as StageFrame

/** An edge `by` px from `at`, on a whole device pixel: at 1:1 every pixel of the picture is then one of the screen's. */
const snap = (by: number, at: number, dpr: number): number => Math.round((by + at) * dpr) / dpr - at

type PictureProps = {
  url: string
  /** Shown before it has loaded: the placeholder, which has nothing under it. */
  instant?: boolean
  priority: 'high' | 'low'
  onReady?(): void
  onFail?(): void
}

/** One `<img>` that turns visible only once it is decoded, so the swap never paints an empty frame. */
function Picture({ url, instant = false, priority, onReady, onFail }: PictureProps): ReactElement {
  const [ready, setReady] = useState(false)
  return (
    <img
      src={url}
      alt=""
      decoding="sync"
      fetchPriority={priority}
      draggable={false}
      data-ready={ready ? '' : undefined}
      onLoad={(event) => {
        const img = event.currentTarget
        const show = (): void => {
          if (!img.isConnected) return
          setReady(true)
          onReady?.()
        }
        // A decode refused for want of memory still leaves a loaded picture, which paints by itself.
        img.decode().then(show, show)
      }}
      onError={onFail}
      className={cn(
        'absolute inset-0 size-full max-w-none object-contain select-none',
        !ready && !instant && 'invisible',
      )}
    />
  )
}

type LayerProps = {
  id: string
  cell: StageFrame
  /** The photo's place in `cell` at fit. */
  rect: StageFrame
  shown: boolean
  current: boolean
  /** Marks the current one of several. */
  marked: boolean
  fast: boolean
  dpr: number
  motion: StageMotion
  /** The only photo on the stage and no zoom is kept: its zoom starts anew with it. */
  alone: boolean
  /** The photos the zoom was last reset for. */
  viewOf: RefObject<string>
  steps: readonly number[]
  src: PhotoStageProps['src']
  placeholder: string
  original: PhotoOriginal | undefined
  /** Loads the original ahead: the zoom is kept and a step comes here next. */
  eager: boolean
  overlay: ReactNode
  onRetry(): void
}

/** One mounted photo. A step changes only which layer is visible. */
function Layer({
  id,
  cell,
  rect,
  shown,
  current,
  marked,
  fast,
  dpr,
  motion,
  alone,
  viewOf,
  steps,
  src,
  placeholder,
  original,
  eager,
  overlay,
  onRetry,
}: LayerProps): ReactElement {
  const t = useMessages(photos, common)
  const box = useRef<HTMLDivElement>(null)
  const [best, setBest] = useState<{ px: number; url: string } | null>(null)
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())
  const [full, setFull] = useState(false)

  const fitted = longEdge(rect) * dpr
  const largest = steps.at(-1) ?? PLACEHOLDER_PX
  const { subscribe } = motion.view
  // While a step renders, the zoom is still the last photo's: this one starts at fit.
  const zoomed = (): boolean =>
    shown && (!alone || viewOf.current === id) && motion.view.live().scale * motion.goalScale() > 1
  const wanted = useSyncExternalStore(
    subscribe,
    () => stepFor(steps, zoomed() ? fitted * motion.goalScale() : fitted),
    () => stepFor(steps, fitted),
  )
  // The original is asked for past the largest step and kept until the picture is back at fit.
  const deep = useSyncExternalStore(
    subscribe,
    () => {
      if (!zoomed()) return 'none'
      return fitted * motion.goalScale() > largest + 1 ? 'full' : 'keep'
    },
    () => 'none',
  )
  if ((deep === 'full' || eager) && !full) setFull(true)
  if (deep === 'none' && !eager && full) setFull(false)
  const asked = eager || ((full || deep === 'full') && deep !== 'none')
  const file = asked && original && longEdge(original) > largest ? original.src : null

  const floor = best?.px ?? 0
  const target = Math.max(floor, fast ? (steps[0] ?? PLACEHOLDER_PX) : wanted)
  const url = src(id, target)
  const lost = failed.has(url) || (file !== null && failed.has(file))
  const fail = (which: string) => (): void => setFailed((all) => new Set(all).add(which))
  const priority = shown ? 'high' : 'low'

  const { width, height } = rect
  // Written past React, so a wheel or a drag moves the picture without a commit.
  useIsomorphicLayoutEffect(() => {
    const node = box.current
    if (node === null || !shown) return
    const draw = (): void => {
      const { scale, ox, oy } = motion.view.live()
      if (scale === 1) {
        node.style.transform = ''
        return
      }
      const x = snap(ox * width + (width * (1 - scale)) / 2, cell.x + rect.x, dpr)
      const y = snap(oy * height + (height * (1 - scale)) / 2, cell.y + rect.y, dpr)
      node.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
    }
    draw()
    const off = motion.view.subscribe(draw)
    return () => {
      off()
      node.style.transform = ''
    }
  }, [motion, shown, width, height, cell.x, cell.y, rect.x, rect.y, dpr])

  return (
    <div
      data-photo={id}
      data-current={current ? '' : undefined}
      className={cn('absolute overflow-hidden', !shown && 'invisible')}
      style={{ left: cell.x, top: cell.y, width: cell.width, height: cell.height }}
    >
      <div
        ref={box}
        data-picture=""
        className="absolute origin-top-left"
        style={{ left: rect.x, top: rect.y, width, height }}
      >
        {best === null && !failed.has(placeholder) ? (
          <Picture
            key={`placeholder ${placeholder}`}
            url={placeholder}
            instant
            priority={priority}
            onFail={fail(placeholder)}
          />
        ) : null}
        {best !== null && best.url !== url ? (
          <Picture key={best.url} url={best.url} priority={priority} />
        ) : null}
        {failed.has(url) ? null : (
          <Picture
            key={url}
            url={url}
            priority={priority}
            onReady={() => setBest({ px: target, url })}
            onFail={fail(url)}
          />
        )}
        {file === null || failed.has(file) ? null : (
          <Picture key={`original ${file}`} url={file} priority={priority} onFail={fail(file)} />
        )}
      </div>
      {marked ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 ring-2 ring-primary ring-inset"
        />
      ) : null}
      {shown && overlay !== undefined && overlay !== null ? (
        <div
          data-over=""
          className="pointer-events-none absolute"
          style={{ left: rect.x, top: rect.y, width, height }}
        >
          {overlay}
        </div>
      ) : null}
      {shown && lost ? (
        <output
          data-over=""
          className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-4"
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-card border border-border bg-popover px-3 py-2 text-sm text-foreground">
            {t('photos.failed')}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFailed(new Set())
                onRetry()
              }}
            >
              {t('common.retry')}
            </Button>
          </div>
        </output>
      ) : null}
    </div>
  )
}

/** Safari's pinch on a trackpad or a touch screen. */
type GestureEvent = Event & {
  readonly scale: number
  readonly clientX: number
  readonly clientY: number
}

type Drag = { readonly id: number; readonly at: number; x: number; y: number; moved: boolean }

/**
 * A photo viewer that sits in the page: one photo, or two to four compared side by side in one zoom.
 * The neighbours it is given are decoded ahead, so a step shows the next photo in the next frame, and
 * a sharper picture replaces a smaller one without moving an edge. Wheel, pinch and drag zoom and pan;
 * a click or `control` goes between fit and 1:1. It takes the focus when it mounts, and its keys
 * (the arrows, Escape back to fit) act only while the focus is inside. The surround is the CSS variable
 * `--photo-stage`, by default the card surface. With `openFrom` the picture flies out of a thumbnail,
 * and `control.close()` flies it back. The stage never closes itself: Escape at fit, or while it zooms
 * back to fit, passes on to the app, which calls `close()`.
 *
 * @useWhen a page shows large photos one after another, or a few to choose between: culling, review, an editor.
 * @neverWhen a few pictures open over the page and close again (`Lightbox`).
 * @instead Lightbox
 *
 * @example
 * <PhotoStage frames={[photo]} current={photo.id} onCurrentChange={setId} near={near}
 *   src={(id, px) => `/photos/${id}?px=${px}`} onStep={(delta) => step(delta)} />
 *
 * @example
 * // The grid stays mounted under the stage, on the same current photo.
 * <PhotoStage {...stage} control={control} openFrom={box} closeTo={(id) => grid.current?.boxOf(id) ?? null} />
 * // On Escape:
 * control.current?.close().then(() => { setOpen(false); grid.current?.focus() })
 */
export function PhotoStage(props: PhotoStageProps): ReactElement | null {
  return props.frames.length === 0 ? null : <Stage {...props} />
}

function Stage({
  frames,
  current,
  onCurrentChange,
  near,
  src,
  steps = STEPS,
  placeholder,
  original,
  control,
  overlay,
  onStep,
  openFrom,
  closeTo,
  keepZoom = false,
  focus,
}: PhotoStageProps): ReactElement {
  const t = useMessages(photos)
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const viewOf = useRef('')
  const [motion] = useState(createStageMotion)
  const [flight] = useState(createStageFlight)
  const [from] = useState(openFrom)
  const opened = useRef(false)
  const [size, setSize] = useState<StageSize>({ width: 0, height: 0 })
  const dpr = useSyncExternalStore(onResize, deviceRatio, () => 1)
  const compare = frames.length > 1
  const keeps = keepZoom && !compare
  const keptZoom = useSyncExternalStore(
    motion.view.subscribe,
    () => keeps && motion.view.live().scale > 1,
    () => false,
  )

  // Known while rendering, so the first render of a fast step already asks for the small size only.
  const showing = frames.map((frame) => frame.id).join('\n')
  const [pace, setPace] = useState({ showing, recent: false, fast: false })
  if (pace.showing !== showing) setPace({ showing, recent: true, fast: pace.recent })
  useEffect(() => {
    if (!pace.recent) return
    const timer = setTimeout(
      () => setPace((now) => ({ ...now, recent: false, fast: false })),
      FAST_MS,
    )
    return () => clearTimeout(timer)
  }, [pace])

  const aspects = frames.map(({ ratio }) => (Number.isFinite(ratio) && ratio > 0 ? ratio : 1.5))
  const mean = aspects.reduce((sum, aspect) => sum + aspect, 0) / aspects.length
  const layout = layoutFrames(frames.length, size, mean)
  const whole: StageFrame = { x: 0, y: 0, ...size }
  const cells = layout.frames.map((frame) => ({
    x: frame.x - (layout.cell.width - frame.width) / 2,
    y: frame.y - (layout.cell.height - frame.height) / 2,
    ...layout.cell,
  }))
  const rects = aspects.map((aspect) => fitIn(layout.cell, aspect))
  const oneToOne = Math.max(
    ...frames.map(({ id }, i) => {
      const file = original?.(id)
      const long = file ? longEdge(file) : (steps.at(-1) ?? PLACEHOLDER_PX)
      return oneToOneScale(long, longEdge(rects[i] as StageFrame), dpr)
    }),
  )

  const goTo = (goal: StageGoal, point?: StagePoint, middle?: StageMiddle): void => {
    if (flight.closing() !== null) return
    flight.end()
    motion.go(goal, prefersStill(root.current), point, middle)
  }
  const zoomToFocus = (): void => goTo('actual', undefined, focus?.(current) ?? undefined)
  const currentPicture = (): HTMLElement | null =>
    root.current?.querySelector<HTMLElement>('[data-current] > [data-picture]') ?? null
  const close = (): Promise<void> => {
    const running = flight.closing()
    if (running !== null) return running
    // A zoom on its way back lands first, so the flight starts from fit.
    if (motion.atFit()) motion.settle()
    const picture = currentPicture()
    const flies =
      from !== undefined &&
      !prefersStill(root.current) &&
      motion.atFit() &&
      motion.view.live().scale === 1
    const to = flies ? (closeTo?.(current) ?? null) : null
    if (picture === null || to === null) return Promise.resolve()
    drag.current = null
    return flight.close(picture, to)
  }
  const toggle = (point?: StagePoint): void => goTo(motion.atFit() ? 'actual' : 'fit', point)

  /** The frame under a point of the viewport, -1 between them, and the point as the controller takes it. */
  const hit = (clientX: number, clientY: number): { at: number; point: StagePoint } => {
    const stage = root.current?.getBoundingClientRect()
    const x = clientX - (stage?.left ?? 0)
    const y = clientY - (stage?.top ?? 0)
    const inside = cells.findIndex(
      (cell) => x >= cell.x && x < cell.x + cell.width && y >= cell.y && y < cell.y + cell.height,
    )
    const nearest = Math.max(0, inside)
    const cell = cells[nearest] as StageFrame
    const rect = rects[nearest] as StageFrame
    return {
      at: inside,
      point: {
        px: (x - cell.x - cell.width / 2) / (rect.width || 1),
        py: (y - cell.y - cell.height / 2) / (rect.height || 1),
      },
    }
  }

  useIsomorphicLayoutEffect(() => {
    const node = root.current
    if (node === null) return
    const measure = (): void => {
      const { clientWidth: width, clientHeight: height } = node
      setSize((now) => (now.width === width && now.height === height ? now : { width, height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const shape = [...aspects, layout.cell.width, layout.cell.height, oneToOne].join(' ')
  useIsomorphicLayoutEffect(() => {
    motion.setContext({ aspects, cell: layout.cell, oneToOne })
    // `shape` is these values, compared by value.
  }, [motion, shape])
  useIsomorphicLayoutEffect(() => {
    drag.current = null
    flight.end()
    motion.settle()
    if (compare) motion.view.resetPan()
    else if (!keepZoom) motion.view.fit()
    else {
      const point = focus?.(current)
      if (point) motion.view.centreOn(point.x, point.y)
    }
    viewOf.current = showing
  }, [motion, showing, compare])
  // Before the first paint of the picture, so it is never seen in its place and then in the thumbnail.
  useIsomorphicLayoutEffect(() => {
    if (opened.current || size.width === 0 || size.height === 0) return
    opened.current = true
    const picture = currentPicture()
    if (from !== undefined && picture !== null && !prefersStill(root.current))
      flight.open(picture, from)
  }, [flight, size])
  useEffect(() => motion.hold, [motion])
  useEffect(() => flight.dispose, [flight])
  useEffect(() => root.current?.focus({ preventScroll: true }), [])

  useImperativeHandle(control, () => ({
    fit: () => goTo('fit'),
    actual: zoomToFocus,
    toggle: () => (motion.atFit() ? zoomToFocus() : goTo('fit')),
    close,
    frame: () => {
      const picture = currentPicture()
      const image = [...(picture?.querySelectorAll<HTMLImageElement>('img[data-ready]') ?? [])].at(
        -1,
      )
      return picture && image ? { box: picture.getBoundingClientRect(), image } : null
    },
  }))

  // Native, because React listens for wheel passively and does not know Safari's gestures.
  const onZoom = useRef<(factor: number, clientX: number, clientY: number) => void>(() => {})
  useIsomorphicLayoutEffect(() => {
    onZoom.current = (factor, clientX, clientY) => {
      if (flight.closing() !== null) return
      flight.end()
      motion.hold()
      motion.view.zoomAbout(factor, hit(clientX, clientY).point)
    }
  })
  useEffect(() => {
    const node = root.current
    if (node === null) return
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      const pinch = event.ctrlKey && event.deltaMode === 0 && Math.abs(event.deltaY) < PINCH_DELTA
      const { deltaMode } = event
      const deltaY = pinch ? event.deltaY * PINCH_GAIN : event.deltaY
      onZoom.current(wheelFactor({ deltaY, deltaMode }), event.clientX, event.clientY)
    }
    let start = 1
    const onGestureStart = (event: Event): void => {
      event.preventDefault()
      drag.current = null
      motion.hold()
      start = motion.view.live().scale
    }
    const onGestureChange = (event: Event): void => {
      event.preventDefault()
      const { scale, clientX, clientY } = event as GestureEvent
      onZoom.current((start * scale) / motion.view.live().scale, clientX, clientY)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    node.addEventListener('gesturestart', onGestureStart)
    node.addEventListener('gesturechange', onGestureChange)
    return () => {
      node.removeEventListener('wheel', onWheel)
      node.removeEventListener('gesturestart', onGestureStart)
      node.removeEventListener('gesturechange', onGestureChange)
    }
  }, [motion])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary || event.button !== 0 || flight.closing() !== null) return
    if ((event.target as Element).closest('[data-over]') !== null) return
    const { pointerId: id, clientX: x, clientY: y } = event
    drag.current = { id, at: hit(x, y).at, x, y, moved: false }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const held = drag.current
    if (held === null || held.id !== event.pointerId) return
    // Let go outside the stage before the drag took the pointer.
    if (event.buttons === 0) {
      drag.current = null
      return
    }
    const dx = event.clientX - held.x
    const dy = event.clientY - held.y
    if (!held.moved) {
      if (Math.hypot(dx, dy) < CLICK) return
      held.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      flight.end()
      motion.hold()
    }
    held.x = event.clientX
    held.y = event.clientY
    const rect = rects[Math.max(0, held.at)] as StageFrame
    motion.view.panBy(dx / rect.width, dy / rect.height)
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    const held = drag.current
    if (held === null || held.id !== event.pointerId) return
    drag.current = null
    if (held.moved) return
    if (!compare) {
      toggle(hit(event.clientX, event.clientY).point)
      return
    }
    const id = frames[held.at]?.id
    if (id !== undefined && id !== current) onCurrentChange(id)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return
    if (isTextField(event.target as Element)) return
    if (flight.closing() !== null) {
      // Escape still reaches the app, whose second `close()` is the same promise.
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') event.preventDefault()
      return
    }
    if (event.key === 'Escape') {
      // A zoom already on its way back has nothing left to undo, so a fast second press is the app's.
      if (motion.atFit()) return
      event.preventDefault()
      goTo('fit')
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const right = event.key === 'ArrowRight'
    flight.end()
    if (compare) {
      event.preventDefault()
      // The frames stand left to right in every script, so the keys do too.
      const next = frames[frames.findIndex((frame) => frame.id === current) + (right ? 1 : -1)]
      if (next !== undefined) onCurrentChange(next.id)
      return
    }
    if (onStep === undefined) return
    event.preventDefault()
    // A focused control of this photo leaves with it, and the next key press must still arrive here.
    event.currentTarget.focus({ preventScroll: true })
    onStep(right === isRtl(event.currentTarget) ? -1 : 1)
  }

  const visible = new Set(frames.map((frame) => frame.id))
  const ahead = near.slice(0, NEAR).filter((id) => !visible.has(id))
  const next = new Set(keptZoom ? near.slice(0, 2) : [])
  // Side by side the order is the reading order; alone it is fixed, so a step moves no node.
  const mounted = compare
    ? [...visible, ...new Set(ahead)]
    : [...new Set([...visible, ...ahead])].toSorted()

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the picture itself is dragged, clicked and stepped; every pointer action has a key or `control`
    <div
      ref={root}
      data-slot="photo-stage"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a named region of pictures; fieldset is for form controls
      role="group"
      aria-label={t('photos.stage')}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the stage takes the arrow keys itself
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null
      }}
      className="relative size-full min-h-0 min-w-0 touch-pinch-zoom overflow-hidden bg-(--photo-stage,var(--basalt-card)) select-none focus-ring"
    >
      {size.width === 0 || size.height === 0
        ? null
        : mounted.map((id) => {
            const at = frames.findIndex((frame) => frame.id === id)
            const shown = at >= 0
            const cell = shown
              ? (cells[at] as StageFrame)
              : compare
                ? (cells[0] as StageFrame)
                : whole
            return (
              <Layer
                key={id}
                id={id}
                cell={cell}
                // A neighbour's shape is not known yet: 3:2 asks for the size most photos need.
                rect={shown ? (rects[at] as StageFrame) : fitIn(cell, 1.5)}
                shown={shown}
                current={shown && (!compare || id === current)}
                marked={compare && id === current}
                fast={pace.fast}
                dpr={dpr}
                motion={motion}
                alone={!compare && !keepZoom}
                viewOf={viewOf}
                steps={steps}
                src={src}
                placeholder={placeholder ? placeholder(id) : src(id, PLACEHOLDER_PX)}
                original={shown || next.has(id) ? original?.(id) : undefined}
                eager={keptZoom && next.has(id)}
                overlay={shown ? overlay?.(id) : undefined}
                onRetry={() => root.current?.focus({ preventScroll: true })}
              />
            )
          })}
    </div>
  )
}
