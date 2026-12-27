// Fixture: old-anatomy/toast. Cases split on the @valid / @invalid marker lines.
// @invalid
export const a = <div className="[&_[data-slot=toast-viewport]]:hidden" />
// @invalid
export const a = document.querySelector('[data-slot="toast-viewport"]')
// @invalid
export const a = <div className="data-limited:opacity-0" />
// @invalid
export const a = <div className="translate-y-(--toast-offset-y)" />
// @invalid
export const a = <div className="translate-x-(--toast-swipe-movement-x)" />
// @valid
export const a = <div className="[&_[data-slot=toast-region]]:hidden" />
// @valid
export const a = <div className="translate-y-(--toast-offset)" />
// @valid
export const a = document.querySelector('[data-slot="toast"]')
