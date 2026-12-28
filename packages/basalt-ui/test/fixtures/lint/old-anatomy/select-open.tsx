// Fixture: old-anatomy/select-open. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="select-trigger"][data-popup-open]'
// @invalid
export const a = 'data-[slot=select-trigger]:data-popup-open:bg-accent'
// @invalid
import { SelectTrigger as Trigger } from 'basalt-ui/ui/select'
export const a = <Trigger aria-label="Stage" className="data-popup-open:bg-accent" />
// @invalid
export const a = 'data-[slot=combobox-trigger]:data-popup-open:bg-accent'
// @invalid
export const a = '[data-slot="menu-trigger"][data-popup-open]'
// @invalid
import { MenuTrigger as Menu } from 'basalt-ui/ui/menu'
export const a = <Menu className="data-popup-open:bg-accent">Open</Menu>
// @invalid
import { MenuSub } from 'basalt-ui/ui/menu'
export const a = (
  <MenuSub label="Move to" className="data-popup-open:bg-accent">
    x
  </MenuSub>
)
// @invalid
export const a = '[data-slot="context-menu-trigger"][data-popup-open]'
// @valid
export const a = 'data-[slot=dropdown-menu-trigger]:data-popup-open:bg-accent'
// @valid
export const a = '[data-slot="navigation-menu-trigger"][data-popup-open]'
// @valid
export const a = '[data-slot="select-trigger"][data-open]'
// @invalid
export const a = '[data-slot="popover-trigger"][data-popup-open]'
// @invalid
import { PopoverTrigger } from 'basalt-ui/ui/popover'
export const a = <PopoverTrigger className="data-popup-open:bg-accent">Open</PopoverTrigger>
// @valid
import { Button } from 'basalt-ui/ui/button'
export const a = <Button className="data-popup-open:bg-accent">Open</Button>
