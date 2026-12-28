// Fixture: old-anatomy/popups. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="tooltip"]'
// @invalid
export const a = <div className="**:data-[slot=tooltip]:px-2" />
// @valid
export const a = '[data-slot="tooltip-content"]'
// @valid
export const a = '[data-name="tooltip"]'
