/**
 * The one reveal of a sideways tab strip, shared by `PageBar`'s tabs, `TabsList` and `DocumentTabs`.
 */

const px = (length: string): number => Number.parseFloat(length) || 0

/**
 * The left and right edges of the window a strip's list shows whole: inside its padding and scroll
 * padding, which both keep a tab clear of an arrow or a fade.
 */
export function stripWindow(list: HTMLElement): { left: number; right: number } {
  const style = getComputedStyle(list)
  const view = list.getBoundingClientRect()
  return {
    left: view.left + Math.max(px(style.scrollPaddingLeft), px(style.paddingLeft)),
    right: view.right - Math.max(px(style.scrollPaddingRight), px(style.paddingRight)),
  }
}

/**
 * How far the list must still scroll to show the element whole in the window past its padding and
 * scroll padding, the nearer edge first. 0: it is whole, the list is at its end, or the element is
 * wider than the window and already in it, where scrolling would only move the cut to the other edge.
 *
 * @example
 * list.scrollBy({ left: revealShift(list, tab), behavior: 'instant' })
 */
export function revealShift(list: HTMLElement, element: HTMLElement): number {
  const style = getComputedStyle(list)
  const { left, right } = stripWindow(list)
  const own = element.getBoundingClientRect()
  const cutLeft = own.left - left
  const cutRight = own.right - right
  let shift = cutLeft < 0 ? cutLeft : Math.max(cutRight, 0)
  if (own.width > right - left) {
    if (own.right > left && own.left < right) return 0
    // Wholly out of sight: the nearer edge brings it in.
    shift = cutLeft < 0 ? cutRight : cutLeft
  }
  const max = Math.max(0, list.scrollWidth - list.clientWidth)
  // `scrollLeft` runs from 0 down to the negative overflow in a right-to-left list.
  const lowest = (style.direction === 'rtl' ? -max : 0) - list.scrollLeft
  const clamped = Math.min(Math.max(shift, lowest), lowest + max)
  return Math.abs(clamped) < 1 ? 0 : clamped
}

/**
 * For a strip's `onFocus`: scrolls an item the keyboard reached clear of the edge controls, which the
 * browser's own focus scroll does not. Keys only: a scroll on a press would move the item from the pointer.
 *
 * @example
 * <nav onFocus={(event) => revealFocused(event.currentTarget, event.target, 'a')} />
 */
export function revealFocused(list: HTMLElement, target: EventTarget, selector: string): void {
  const item = target as HTMLElement
  if (!item.matches(`${selector}:focus-visible`)) return
  const shift = revealShift(list, item)
  if (shift !== 0) list.scrollBy?.({ left: shift, behavior: 'instant' })
}
