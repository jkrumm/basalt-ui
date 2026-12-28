// Fixture: old-anatomy/alert-close. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="alert-dialog-content"] [data-slot="dialog-close"]'
// @invalid
export const a = '[data-slot="alert-dialog-content"] [data-slot="dialog-title"]'
// @valid
export const a = '[data-slot="alert-dialog-content"] [data-slot="alert-dialog-close"]'
// @valid
export const a = '[data-slot="dialog-content"] [data-slot="dialog-close"]'
// @valid
export const a = '[data-slot="alert-dialog-content"], [data-slot="dialog-close"]'
