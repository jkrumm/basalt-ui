/** A typed number read as a locale writes it. */

/** The marks of a locale and its group sizes: `inner` between marks, `last` before the decimal. */
type Marks = { group: string; decimal: string; inner: number; last: number }

const marks = new Map<string, Marks>()

function marksOf(locale: string): Marks {
  let found = marks.get(locale)
  if (found === undefined) {
    // Long enough to show both sizes: `en-IN` groups `1,23,45,67,890.6`.
    const parts = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(
      1234567890.6,
    )
    const of = (type: Intl.NumberFormatPartTypes, fallback: string): string =>
      parts.find((part) => part.type === type)?.value ?? fallback
    const sizes = parts.filter((part) => part.type === 'integer').map((part) => part.value.length)
    const last = sizes.at(-1) ?? 3
    found = {
      group: of('group', ''),
      decimal: of('decimal', '.'),
      inner: sizes.at(-2) ?? last,
      last,
    }
    marks.set(locale, found)
  }
  return found
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * `'1,5'` is one and a half in `de` and `'1.234,5'` is grouped; `null` for anything else, a group mark
 * out of place included, so `'1.5'` under `de` is refused and never read as fifteen. A space may
 * stand for the group mark where the locale groups with one.
 */
export function parseNumber(text: string, locale: string): number | null {
  const { group, decimal, inner, last } = marksOf(locale)
  const spaced = /^\s$/.test(group)
  // A formatted figure in `he`, `ar` or `fa` carries invisible direction marks beside its sign.
  const trimmed = text
    .replace(/\u061c|\u200e|\u200f/g, '')
    .trim()
    .replace('\u2212', '-')
  const typed = spaced ? trimmed.replace(/\s/g, group) : trimmed
  const sep = escape(group)
  const grouped = group === '' ? '' : `|\\d{1,${inner}}(?:${sep}\\d{${inner}})*${sep}\\d{${last}}`
  const mark = escape(decimal)
  const shape = new RegExp(`^[+-]?(?:(?:\\d+${grouped})(?:${mark}\\d*)?|${mark}\\d+)$`)
  if (!shape.test(typed)) return null
  const plain = group === '' ? typed : typed.split(group).join('')
  const value = Number(plain.replace(decimal, '.'))
  return Number.isFinite(value) ? value : null
}
