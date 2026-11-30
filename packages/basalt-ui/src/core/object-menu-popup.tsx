/**
 * The popup of an object's menu: groups of actions with a separator between them. It is the file
 * that imports `ui/menu` (and so Base UI's menu) for the parts that load it lazily through
 * `objectMenuChunk`, so a list or a card pays for the menu only once a reader asks for it.
 */
import { Fragment } from 'react'
import type { ReactElement, RefObject } from 'react'
import { Menu, MenuContent, MenuSeparator } from '../ui/menu'
import { actionMenuItems } from './action-menu-items'
import type { Action } from './action'

export type ObjectMenuPopupProps = {
  /** The part's own menu button, or the point of a right click: the popup's anchor. */
  anchor: RefObject<HTMLElement | null> | { getBoundingClientRect: () => DOMRect }
  /** The popup opened at a point, not from a button: focus is not sent to the button. */
  pointer: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Drawn in order, an empty group skipped. */
  groups: readonly (readonly Action[])[]
  /** Prints the actions' chords: only for a part that binds them (a table's rows). */
  chords?: boolean | undefined
}

export function ObjectMenuPopup({
  anchor,
  pointer,
  open,
  onOpenChange,
  groups,
  chords = false,
}: ObjectMenuPopupProps): ReactElement {
  const close = (): void => onOpenChange(false)
  const shown = groups.filter((group) => group.length > 0)
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <MenuContent
        anchor={anchor}
        align={pointer ? 'start' : 'end'}
        {...(!pointer && { finalFocus: anchor as RefObject<HTMLElement | null> })}
        // The popup is portalled but React still bubbles its events to the part it opens from: a
        // click or a key in it must not reach the row or card.
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        {shown.map((group, index) => (
          <Fragment key={group[0]?.id ?? index}>
            {index > 0 && <MenuSeparator />}
            {actionMenuItems(group, undefined, { after: close, chords })}
          </Fragment>
        ))}
      </MenuContent>
    </Menu>
  )
}
