/**
 * The popup half of a `KanbanCard`'s menu. It is the only file of `./cards` that imports
 * `ui/menu` (and so Base UI's menu), and `kanban-card` reaches it through `import()` alone, on the
 * first intent, so the card's initial graph stays inside its size ceiling (concept E6, S6).
 */
import type { ReactElement, RefObject } from 'react'
import { actionMenuItems } from '../common/action-menu-items'
import type { Action } from '../core/action'
import { Menu, MenuContent, MenuSeparator } from '../ui/menu'

export type KanbanMenuPopupProps = {
  /** The card's own menu button, or the point of a right click: the popup's anchor. */
  anchor: RefObject<HTMLButtonElement | null> | { getBoundingClientRect: () => DOMRect }
  /** The popup opened at a point, not from the button: it grows from the point and focus is not returned to the button. */
  pointer: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  moves: readonly Action[]
  extras: readonly Action[]
}

export function KanbanMenuPopup({
  anchor,
  pointer,
  open,
  onOpenChange,
  moves,
  extras,
}: KanbanMenuPopupProps): ReactElement {
  const close = (): void => onOpenChange(false)
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <MenuContent
        anchor={anchor}
        align={pointer ? 'start' : 'end'}
        {...(!pointer && { finalFocus: anchor as RefObject<HTMLButtonElement | null> })}
      >
        {actionMenuItems(moves, undefined, { after: close })}
        {moves.length > 0 && extras.length > 0 && <MenuSeparator />}
        {actionMenuItems(extras, undefined, { after: close })}
      </MenuContent>
    </Menu>
  )
}
