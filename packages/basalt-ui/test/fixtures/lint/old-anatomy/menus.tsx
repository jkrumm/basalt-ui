// Fixture: old-anatomy/menus. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="menu-sub"]'
// @invalid
export const a = <div className="**:data-[slot=menu-sub]:px-2" />
// @invalid
export const a = '[data-slot="context-menu-content"]'
// @valid
export const a = '[data-name="context-menu-content"]'
// @valid
export const a = '[data-name="menu-sub"]'
// @valid
export const a = '[data-slot="menu-trigger"][data-open]'
