// Fixture: old-anatomy/buttons. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = <div className="**:data-[slot=segmented-item]:px-2" />
// @invalid
export const a = document.querySelector('[data-slot="copy-button"]')
// @invalid
export const a = '[data-slot=pressable] > svg'
// @valid
export const a = <div className="**:data-[name=segmented-item]:px-2" />
// @valid
export const a = document.querySelector('[data-slot="button"][data-name="copy-button"]')
