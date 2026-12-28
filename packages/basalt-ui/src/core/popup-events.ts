import type { MouseEvent } from 'react'

/**
 * Keeps a click in a popup away from the row or card it opens from. A router link has already
 * prevented the default by now, and UI SDK closes the menu for it from a `window` listener: then
 * only React's walk stops, so the native event still reaches the window.
 */
export function stopAtPopup(event: MouseEvent): void {
  if (!event.defaultPrevented) return event.stopPropagation()
  event.isPropagationStopped = () => true
}

/**
 * Where the popup opened from `row` is drawn: beside the list or table of a row that is one of its
 * children, since neither takes a `div` among them. `null` leaves the popup where it is rendered.
 */
export function popupHostFor(row: Element): HTMLElement | null {
  if (row.tagName === 'LI') return row.parentElement?.parentElement ?? null
  return row.tagName === 'TR' ? (row.closest('table')?.parentElement ?? null) : null
}
