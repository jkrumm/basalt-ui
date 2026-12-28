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
// @valid
export const a = '[data-slot="select-trigger"][data-open]'
// @valid
export const a = '[data-slot="popover-trigger"][data-popup-open]'
// @valid
import { Button } from 'basalt-ui/ui/button'
export const a = <Button className="data-popup-open:bg-accent">Open</Button>
