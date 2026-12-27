// Fixture: old-anatomy/disclosure. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = <div className="**:data-[slot=tabs-trigger]:px-2" />
// @invalid
export const a = '[data-slot="tabs-content"] > button'
// @invalid
export const a = <div className="[&_[data-slot=accordion-content]]:p-4" />
// @invalid
export const a = root.querySelector('[data-slot="collapsible-content"]')
// @invalid
export const a = <i className="group-data-panel-open:rotate-90" />
// @valid
export const a = <div className="**:data-[slot=tabs-tab]:px-2" />
// @valid
export const a = <i className="group-data-open:rotate-90" />
// @valid
export const a = '[data-slot="tabs-trigger-icon"]'
