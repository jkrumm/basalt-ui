// @invalid
export const nf = new Intl.NumberFormat('en')
// @invalid
export const day = (d) => Intl.DateTimeFormat('de', { month: 'short' }).format(d)
// @invalid
export const rtf = new Intl.RelativeTimeFormat('en')
// @invalid
const Formatter = globalThis.Intl.NumberFormat
// @invalid
const { DateTimeFormat } = Intl
// @invalid
export const nf2 = new Intl['NumberFormat']('en')
// @valid
export const zone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone
// @valid
export const locale = () => Intl.NumberFormat().resolvedOptions().locale
// @valid
export const known = Intl.DateTimeFormat.supportedLocalesOf(['de'])
// @valid
export const is = (v) => v instanceof Intl.NumberFormat
// @valid
export const collator = new Intl.Collator('en')
// @valid
// @filename src/a.test.tsx
export const nf = new Intl.NumberFormat('en')
