/**
 * The popup of an object's menu: groups of actions with a separator between them. It is the file
 * that imports `ui/menu` (and so Base UI's menu) for the parts that load it lazily through
 * `objectMenuChunk`, so a list or a card pays for the menu only once a reader asks for it.
 */
import { Fragment } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'
import { Menu, MenuContent, MenuSeparator } from '../ui/menu'
import { actionMenuItems } from './action-menu-items'
import { isSubmenu } from './action'
import { stopAtPopup } from './popup-events'
import type { Action, MenuEntry } from './action'

export type ObjectMenuPopupProps = {
  /** The part's own menu button, or the point of a right click: the popup's anchor. */
  anchor: RefObject<HTMLElement | null> | { getBoundingClientRect: () => DOMRect }
  /** The popup opened at a point, not from a button: focus is not sent to the button. */
  pointer: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Drawn in order, an empty group skipped. */
  groups: readonly (readonly MenuEntry[])[]
  /** Rows drawn above the groups: the card menu's quick rows. */
  lead?: ReactNode
  /** Draws one group's rows; the default draws actions, so a submenu entry needs the card popup's. */
  items?: ((group: readonly MenuEntry[], options: { after: () => void }) => ReactNode) | undefined
  /** Names the menu for assistive tech where no trigger does (a chip's choices). */
  label?: string | undefined
  /** Prints the actions' chords: only for a part that binds them (a table's rows). */
  chords?: boolean | undefined
  /** Where the popup is drawn, when the part cannot hold it (a list or table row). */
  container?: HTMLElement | undefined
}

export function ObjectMenuPopup({
  anchor,
  pointer,
  open,
  onOpenChange,
  groups,
  lead,
  items,
  label,
  chords = false,
  container,
}: ObjectMenuPopupProps): ReactElement {
  const close = (): void => onOpenChange(false)
  const shown = groups.filter((group) => group.length > 0)
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <MenuContent
        anchor={anchor}
        {...(container !== undefined && { container })}
        align={pointer ? 'start' : 'end'}
        {...(label !== undefined && { 'aria-label': label })}
        {...(!pointer && { finalFocus: anchor as RefObject<HTMLElement | null> })}
        // React bubbles the popup's events to the part it opens from: a click or a key in it must
        // not reach the row or card.
        onClick={stopAtPopup}
        onKeyDown={(event) => event.stopPropagation()}
      >
        {lead}
        {shown.map((group, index) => (
          <Fragment key={group[0]?.id ?? index}>
            {index > 0 && <MenuSeparator />}
            {items === undefined
              ? actionMenuItems(
                  group.filter((entry): entry is Action => !isSubmenu(entry)),
                  undefined,
                  {
                    after: close,
                    chords,
                  },
                )
              : items(group, { after: close })}
          </Fragment>
        ))}
      </MenuContent>
    </Menu>
  )
}
