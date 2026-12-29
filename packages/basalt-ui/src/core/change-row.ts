/**
 * What a list or table row takes to join the light of its change: `data-lit` and the handlers over
 * the row's own. A pointer on the row, or focus anywhere in it, lights every part of that change.
 */
import type { FocusEvent, PointerEvent } from 'react'
import type { ChangeHover } from './change-hover'

type RowHandlers<E extends Element> = {
  onPointerEnter?: ((event: PointerEvent<E>) => void) | undefined
  onPointerLeave?: ((event: PointerEvent<E>) => void) | undefined
  onFocus?: ((event: FocusEvent<E>) => void) | undefined
  onBlur?: ((event: FocusEvent<E>) => void) | undefined
}

export function changeRowProps<E extends Element>(
  hover: ChangeHover,
  base: RowHandlers<E> = {},
): Required<RowHandlers<E>> & { 'data-lit': '' | undefined } {
  return {
    'data-lit': hover.lit ? '' : undefined,
    onPointerEnter: (event) => {
      base.onPointerEnter?.(event)
      hover.enter()
    },
    onPointerLeave: (event) => {
      base.onPointerLeave?.(event)
      hover.leave()
    },
    onFocus: (event) => {
      base.onFocus?.(event)
      hover.focus()
    },
    onBlur: (event) => {
      base.onBlur?.(event)
      hover.blur()
    },
  }
}
