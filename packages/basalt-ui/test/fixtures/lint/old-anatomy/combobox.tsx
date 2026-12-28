// Fixture: old-anatomy/combobox. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = <div className="**:data-[slot=option-row]:px-2" />
// @invalid
export const a = '[data-slot="option-create"]'
// @invalid
export const a = root.querySelector('[data-slot="option-group-label"]')
// @invalid
export const a = '[data-slot="select-search"]'
// @invalid
export const a = <div className="[&_[data-slot=model-picker-content]]:p-4" />
// @valid
export const a = '[data-slot="combobox-item"]'
// @valid
export const a = '[data-name="option-row"]'
// @valid
export const a = '[data-slot="model-picker-count"]'
// @valid
export const a = '[data-slot="option-label"]'
