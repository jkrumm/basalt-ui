/**
 * A wheel turn over a pinned tooltip scrolls the page behind it. The tooltip is a fixed top-layer
 * element, so its scroll chain ends at the viewport and never reaches the shell's own scroller (the
 * chart's ancestor, `overscroll-behavior: contain`): the turn was lost (Issue 7322). The portal hands
 * the turn to the nearest scroller of the chart that can take it, as a pointer over the chart would.
 */

const LINE_PX = 16

function overflows(value: string): boolean {
  return value === 'auto' || value === 'scroll' || value === 'overlay'
}

/** Whether `el` scrolls on an axis and has room left toward `delta`'s sign. */
function hasRoom(el: Element, axis: 'x' | 'y', delta: number): boolean {
  if (delta === 0) return false
  const style = el.ownerDocument.defaultView?.getComputedStyle(el)
  if (!style || !overflows(axis === 'y' ? style.overflowY : style.overflowX)) return false
  const [offset, size, view] =
    axis === 'y'
      ? [el.scrollTop, el.scrollHeight, el.clientHeight]
      : [el.scrollLeft, el.scrollWidth, el.clientWidth]
  return delta < 0 ? offset > 0 : offset + view < size - 1
}

/** The nearest ancestor of `from` (itself included) that scrolls on `axis` toward `delta`; none for the document. */
function scrollerFor(from: Element, axis: 'x' | 'y', delta: number): Element | undefined {
  const doc = from.ownerDocument
  for (let el: Element | null = from; el; el = el.parentElement) {
    if (el === doc.body || el === doc.documentElement) return undefined
    if (hasRoom(el, axis, delta)) return el
  }
  return undefined
}

/**
 * Forwards `event` from `tooltip` to the scrollers around `anchor`, each axis to its own nearest one (a
 * horizontal strip around the chart takes the sideways part, the shell the vertical), and an axis no
 * element takes to the document, as the viewport would have. The turn is cancelled once any element
 * took part of it, so no axis moves twice; with none to take it, or while the tooltip scrolls itself,
 * the browser's own handling stands.
 */
export function forwardWheel(
  event: WheelEvent,
  tooltip: Element,
  anchor: Element | undefined,
): void {
  if (!anchor || event.defaultPrevented || event.ctrlKey) return
  const unit = event.deltaMode === 1 ? LINE_PX : 1
  const dx = event.deltaX * unit
  const dy = event.deltaY * unit
  if (hasRoom(tooltip, 'y', dy) || hasRoom(tooltip, 'x', dx)) return
  const sideways = scrollerFor(anchor, 'x', dx)
  const vertical = scrollerFor(anchor, 'y', dy)
  if (!sideways && !vertical) return
  const view = anchor.ownerDocument.defaultView
  const page = event.deltaMode === 2
  const turn = (delta: number, raw: number, size: number | undefined): number =>
    page ? Math.sign(raw) * (size ?? 0) : delta
  sideways?.scrollBy({ left: turn(dx, event.deltaX, sideways.clientWidth), behavior: 'instant' })
  vertical?.scrollBy({ top: turn(dy, event.deltaY, vertical.clientHeight), behavior: 'instant' })
  view?.scrollBy({
    left: sideways ? 0 : turn(dx, event.deltaX, view.innerWidth),
    top: vertical ? 0 : turn(dy, event.deltaY, view.innerHeight),
    behavior: 'instant',
  })
  event.preventDefault()
}
