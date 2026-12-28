// Fixture: old-anatomy/drawer. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = <div className="**:data-[slot=sheet-content]:px-2" />
// @invalid
export const a = root.querySelector('[data-slot="sheet-trigger"]')
// @invalid
export const a = '[data-slot="shell-phone-sheet"] button'
// @invalid
export const a = <i className="data-swiping:duration-0" />
// @invalid
export const a = '[data-swipe-direction="down"]'
// @invalid
export const a = <i className="translate-y-(--drawer-swipe-movement-y)" />
// @invalid
export const a = 'var(--drawer-snap-point-offset)'
// @invalid
export const a = <div data-base-ui-swipe-ignore />
// @invalid
export const a = '[data-nested-drawer-open]'
// @invalid
export const a = <i className="h-(--drawer-height)" />
// @invalid
export const a = 'calc(var(--nested-drawers) * 8px)'
// @valid
export const a = '[data-name="sheet-content"]'
// @valid
export const a = '[data-slot="drawer-content"]'
// @valid
export const a = <i className="data-dragging:duration-0" />
