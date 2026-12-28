// Fixture: old-anatomy/choice-controls. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="quick-picks"] [role="radio"]'
// @invalid
export const a = 'data-[slot=swatch-picker]:w-full'
// @valid
export const a = '[data-name="quick-picks"] [role="radio"]'
// @valid
export const a = '[data-slot="radio-group"][data-name="swatch-picker"]'
