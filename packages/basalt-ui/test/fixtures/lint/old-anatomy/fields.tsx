// Fixture: old-anatomy/fields. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = '[data-slot="fieldset"] > [data-slot="field"]'
// @invalid
export const a = 'data-[slot=fieldset-legend]:sr-only'
// @invalid
export const a = '[data-slot="number-field"] button'
// @invalid
export const a = '[data-slot="one-time-code-slot"]'
// @valid
export const a = '[data-slot="field-set"] > [data-slot="field-legend"]'
// @valid
export const a = '[data-slot="number-input"] [data-slot="number-input-control"]'
// @valid
export const a = '[data-slot="otp-input"][data-name="one-time-code"]'
