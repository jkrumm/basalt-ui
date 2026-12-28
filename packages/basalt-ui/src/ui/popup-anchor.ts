import type { RefObject } from 'react'

type Box = { getBoundingClientRect(): DOMRect }

/** A ref as an anchor is a rect read on every check; anything else UI SDK takes as it is. */
export function anchorFrom<A>(anchor: A | RefObject<Element | null>): A | Box {
  if (typeof anchor !== 'object' || anchor === null || !('current' in (anchor as object))) {
    return anchor as A
  }
  const ref = anchor as RefObject<Element | null>
  return { getBoundingClientRect: () => ref.current?.getBoundingClientRect() ?? new DOMRect() }
}

/** `false` leaves focus alone, `true` is the default, a ref is read as it closes. */
export function focusFrom<F>(
  target: F | RefObject<HTMLElement | null> | boolean,
): F | 'none' | (() => HTMLElement | null) | undefined {
  if (target === false) return 'none'
  if (target === true) return undefined
  if (typeof target !== 'object' || target === null || !('current' in (target as object))) {
    return target as F
  }
  const ref = target as RefObject<HTMLElement | null>
  return () => ref.current
}
