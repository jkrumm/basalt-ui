/**
 * The popup of a card's menu: the object menu's popup with the card's extras, the quick rows above
 * the groups and a submenu or a ticked choice among them. A separate lazy chunk from `object-menu-popup`,
 * so a table, a tree or a nav, which draw the plain popup, pay nothing for the submenu or the tooltip.
 */
import type { ReactElement } from 'react'
import { entryMenuItems } from './menu-entries'
import { ObjectMenuPopup } from './object-menu-popup'
import type { ObjectMenuPopupProps } from './object-menu-popup'
import { QuickRows } from './quick-rows'
import type { QuickRow } from './quick-rows'

export type CardMenuPopupProps = Omit<ObjectMenuPopupProps, 'items'> & {
  /** Labelled rows of icon-only buttons above the groups, each with a tooltip of its label. */
  quick?: readonly QuickRow[] | undefined
}

export function CardMenuPopup({ quick, lead, ...props }: CardMenuPopupProps): ReactElement {
  return (
    <ObjectMenuPopup
      {...props}
      lead={
        quick === undefined ? (
          lead
        ) : (
          <QuickRows rows={quick} after={() => props.onOpenChange(false)} />
        )
      }
      items={(group, { after }) => entryMenuItems(group, { after })}
    />
  )
}
