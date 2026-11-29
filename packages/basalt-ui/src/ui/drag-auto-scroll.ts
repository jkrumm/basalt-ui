/**
 * The scroll a drag needs: while a dragged item is held near the edge of a box that can scroll that
 * way, the box scrolls, the nearest scrollable ancestor of the pointer first and the page last. The
 * native drag fires no scroll of its own, so a long list or a wide board could not be reordered past
 * its fold. One loop for the whole page (`SortableList` and `Board` share the engine), driven by the
 * pointer the drag engine reports; it holds no state outside a drag.
 */

/** The band inside each edge where scrolling starts, at most a third of the box. */
const EDGE = 56
/** The most a frame scrolls, at the edge itself: about 1200 px a second. */
const TOP_SPEED = 20

/** One px a frame as the band is entered (less would round to none), then the square of the depth up to the top speed. */
const ramp = (depth: number): number => 1 + (TOP_SPEED - 1) * Math.min(1, depth) ** 2

/**
 * Scroll speed in px per frame for a pointer at `pos` over a box from `start` to `end`: 0 outside the
 * band, then a ramp that grows with the square of the depth, so the first pixels of the band are slow
 * and a pointer held at the edge is fast. Negative towards `start`.
 */
export function edgeSpeed(pos: number, start: number, end: number): number {
  const band = Math.min(EDGE, (end - start) / 3)
  if (band <= 0) return 0
  const toStart = (start + band - pos) / band
  if (toStart > 0) return -ramp(toStart)
  const toEnd = (pos - (end - band)) / band
  if (toEnd > 0) return ramp(toEnd)
  return 0
}

const scrolls = (overflow: string): boolean => overflow === 'auto' || overflow === 'scroll'

/** True when `el` has room left to scroll in the direction of `speed`. */
function room(el: Element, axis: 'x' | 'y', speed: number): boolean {
  const [pos, size, view] =
    axis === 'x'
      ? [el.scrollLeft, el.scrollWidth, el.clientWidth]
      : [el.scrollTop, el.scrollHeight, el.clientHeight]
  return speed < 0 ? pos > 0 : pos + view < size - 1
}

/** One frame: scrolls what the pointer at (`x`, `y`) is near the edge of. True when anything moved. */
export function autoScrollStep(x: number, y: number, doc: Document = document): boolean {
  const root = doc.scrollingElement
  let node: Element | null = doc.elementFromPoint(x, y)
  let movedX = false
  let movedY = false
  while (node !== null && !(movedX && movedY)) {
    const isRoot = node === root
    // The body is no scroller in standards mode: its content scrolls the document.
    if (node !== doc.body || root === doc.body) {
      const style = isRoot ? null : getComputedStyle(node)
      const box = isRoot
        ? {
            left: 0,
            top: 0,
            right: doc.defaultView?.innerWidth ?? 0,
            bottom: doc.defaultView?.innerHeight ?? 0,
          }
        : node.getBoundingClientRect()
      const speedY = edgeSpeed(y, box.top, box.bottom)
      const speedX = edgeSpeed(x, box.left, box.right)
      const goY: boolean =
        !movedY &&
        speedY !== 0 &&
        (style === null || scrolls(style.overflowY)) &&
        room(node, 'y', speedY)
      const goX: boolean =
        !movedX &&
        speedX !== 0 &&
        (style === null || scrolls(style.overflowX)) &&
        room(node, 'x', speedX)
      if (goX || goY)
        node.scrollBy({ left: goX ? speedX : 0, top: goY ? speedY : 0, behavior: 'instant' })
      movedX ||= goX
      movedY ||= goY
    }
    node = node.parentElement
  }
  return movedX || movedY
}

export type AutoScroll = {
  /** A drag began with the pointer at `point`. */
  start(point: { clientX: number; clientY: number }): void
  /** The drag ended. */
  stop(): void
}

/** The document's drag events carry the pointer: the engine's own report only over a drop target. */
const POINTER_EVENTS = ['dragenter', 'dragover', 'drag'] as const

/**
 * The frame loop around `autoScrollStep`: runs from `start` to `stop` and reads the latest pointer each
 * frame. `dragover` fires about every 50 ms while the pointer rests over anything, `dragenter` on each
 * new element and the source's `drag` follows every move (Firefox reports it at 0, 0, which is skipped).
 */
export function createAutoScroll(): AutoScroll {
  let point: { clientX: number; clientY: number } | null = null
  let frame = 0
  const over = (event: DragEvent): void => {
    if (event.clientX === 0 && event.clientY === 0) return
    point = event
  }
  const tick = (): void => {
    if (point === null) return
    autoScrollStep(point.clientX, point.clientY)
    frame = requestAnimationFrame(tick)
  }
  return {
    start(next) {
      point = next
      for (const type of POINTER_EVENTS)
        document.addEventListener(type, over, { capture: true, passive: true })
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(tick)
    },
    stop() {
      point = null
      for (const type of POINTER_EVENTS) document.removeEventListener(type, over, { capture: true })
      cancelAnimationFrame(frame)
    },
  }
}
