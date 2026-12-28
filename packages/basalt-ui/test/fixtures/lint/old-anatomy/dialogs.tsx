// Fixture: old-anatomy/dialogs. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="lightbox"] img'
// @invalid
export const a = <div className="**:data-[slot=lightbox]:px-2" />
// @valid
export const a = '[data-name="lightbox"] img'
// @valid
export const a = '[data-slot="dialog-content"]'
