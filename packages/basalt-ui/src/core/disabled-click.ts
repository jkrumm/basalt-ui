import type { MouseEvent } from 'react'

/**
 * A trigger's `onClick` that stays silent while the trigger is disabled. UI SDK runs the app's handler
 * on a disabled part (marked `data-disabled`, not natively disabled) unless the event is already
 * prevented.
 */
export function unlessDisabled<Element extends HTMLElement>(
  onClick: ((event: MouseEvent<Element>) => void) | undefined,
): (event: MouseEvent<Element>) => void {
  return (event) => {
    if (event.currentTarget.hasAttribute('data-disabled')) event.preventDefault()
    else onClick?.(event)
  }
}
