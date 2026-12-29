import { Component } from 'react'
import type { ReactNode, RefObject } from 'react'
import { cubicBezier, MOTION_DURATION_MS, MOTION_EASE_STANDARD } from '../tokens/motion'

const CARD = '[data-slot="board-item"]'
const SLIDE = 'basalt-board-slide'

type Boxes = ReadonlyMap<string, DOMRect>

/**
 * Slides a card from `from` to where it now is, on the base step of the motion scale. The step is
 * read from `--basalt-dur-base`, which is `0ms` under reduced motion (and `data-motion="reduced"`), so the
 * card then jumps.
 */
function slide(element: HTMLElement, from: DOMRect): void {
  if (typeof element.animate !== 'function') return
  // The box it left was read mid-flight if a slide was running; the new one is read at rest.
  // A test DOM has no `getAnimations`.
  for (const running of element.getAnimations?.() ?? []) if (running.id === SLIDE) running.cancel()
  const to = element.getBoundingClientRect()
  const dx = from.left - to.left
  const dy = from.top - to.top
  if (to.height === 0 || (dx === 0 && dy === 0)) return
  const value = getComputedStyle(element).getPropertyValue('--basalt-dur-base').trim()
  const duration =
    value === ''
      ? MOTION_DURATION_MS.base
      : Number.parseFloat(value) * (/^[\d.]+ms/.test(value) ? 1 : 1000)
  if (!(duration > 0)) return
  // `translate` leaves the drag tilt's `transform` alone; the card rides above its neighbours while it travels.
  element.animate(
    [
      { translate: [dx, dy].map((n) => `${n}px`).join(' '), zIndex: 1 },
      { translate: '0 0', zIndex: 1 },
    ],
    { id: SLIDE, duration, easing: cubicBezier(MOTION_EASE_STANDARD) },
  )
}

type Props = {
  /** Changes when a card changes column, row or position, and for nothing else. */
  order: string
  /** The board: its cards are `data-slot="board-item"` with a `data-item` id. */
  root: RefObject<HTMLElement | null>
  /** The id of a card the pointer carried to its place: it does not travel there a second time. */
  carried: RefObject<string | null>
  children: ReactNode
}

/**
 * Slides every card that a new `order` puts elsewhere, from where it stood: a move, an undo and a
 * change from the server alike. A class, for the one read before React changes the DOM.
 */
export class CardSlides extends Component<Props> {
  override getSnapshotBeforeUpdate(previous: Props): Boxes | null {
    const root = this.props.root.current
    if (previous.order === this.props.order || root === null) return null
    const boxes = new Map<string, DOMRect>()
    for (const card of root.querySelectorAll<HTMLElement>(CARD)) {
      const box = card.getBoundingClientRect()
      // A card of a hidden column has no place to come from.
      if (box.height > 0) boxes.set(card.dataset['item']!, box)
    }
    return boxes
  }

  override componentDidUpdate(_props: Props, _state: unknown, from: Boxes | null): void {
    const { root, carried } = this.props
    if (from === null || root.current === null) return
    const skip = carried.current
    carried.current = null
    for (const card of root.current.querySelectorAll<HTMLElement>(CARD)) {
      const id = card.dataset['item']!
      const box = from.get(id)
      if (box !== undefined && id !== skip) slide(card, box)
    }
  }

  override render(): ReactNode {
    return this.props.children
  }
}
