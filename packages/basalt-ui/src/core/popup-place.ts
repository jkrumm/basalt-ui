import { useState } from 'react'

/**
 * The event a context trigger sends from what was hit as its menu opens (right click, menu key or
 * long press), bubbling, so a tooltip on the way closes and leaves Escape to the menu.
 */
export const CONTEXT_OPEN = 'basalt:context-open'

/** The room in px every popup keeps to the window's edges: the phone page gutter. */
export const POPUP_GUTTER = 8

/**
 * A popup draws where its trigger stands (a table head, a cell, a line of text), in the browser's
 * top layer: the text styles of that place stop at its edge, and the browser's popover box comes off it.
 */
export const TOP_LAYER =
  'm-0 text-start font-normal tracking-normal whitespace-normal normal-case text-foreground'

/** The room in px under a trigger that keeps a popup below it. */
const HOLD_BELOW_ROOM = 192

/**
 * The height that keeps a popup below its trigger, or `undefined` where almost no room is left and
 * it may flip above: a popup capped to the room never overflows it. Measured as the popup opens.
 */
export function heightBelow(trigger: Element | null): number | undefined {
  if (trigger === null) return undefined
  const room = window.innerHeight - trigger.getBoundingClientRect().bottom
  // less the gap to the trigger (4) and to the window's edge
  return room >= HOLD_BELOW_ROOM ? room - 4 - POPUP_GUTTER : undefined
}

/**
 * UI SDK closes a popup from its own content, and a dialog or sheet around it listens on the
 * document for the same key: Escape stops here.
 */
export function stopEscape(event: { key: string; stopPropagation(): void }): void {
  if (event.key === 'Escape') event.stopPropagation()
}

/**
 * Whether a popup's content is in the page: from its first open until it has finished closing. UI SDK
 * keeps a tooltip's content in the page for good, hidden; without this a closed one still sits beside
 * its trigger, where sibling selectors and text queries find it.
 */
export function useShownWhile(open: boolean): [boolean, (open: boolean) => void] {
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  return [
    shown || open,
    (next) => {
      if (!next) setShown(false)
    },
  ]
}
