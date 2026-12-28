import type { ComponentProps, ReactElement } from 'react'

/**
 * A list kept in the flow of the layer around it (a sheet, the palette's dialog) stays out of the
 * top layer by never being shown as a popover; the caller's `static!` drops the position UI SDK
 * writes. The author `flex` outranks the closed-popover rule that would hide it.
 */
function staysInFlow(element: HTMLElement | null): void {
  if (element !== null) element.showPopover = () => {}
}

/** `render` of a content drawn in flow: the same element, marked before UI SDK binds to it. */
export function inFlow({ ref, ...props }: ComponentProps<'div'>): ReactElement {
  return (
    <div
      {...props}
      ref={(element) => {
        staysInFlow(element)
        if (typeof ref === 'function') return ref(element)
        if (ref) ref.current = element
        return undefined
      }}
    />
  )
}
