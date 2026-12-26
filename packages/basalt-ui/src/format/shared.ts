/**
 * Shared low-level pieces of the formatters: the {@link NON_FINITE} sentinel, the memoized `Intl`
 * caches and the number-input guard. A call that names no locale formats in {@link DEFAULT_LOCALE},
 * never the runtime's: the chart layer passes the provider's. The subpath is the single
 * implementation; the chart layer imports it directly (`docs/v3/concepts/charts-cards-kanban.md`).
 */
import { DEFAULT_LOCALE } from './locale'

/**
 * What EVERY formatter in this module prints for input it cannot represent — `NaN`, `±Infinity`,
 * an `Invalid Date`. An em dash (U+2014). A formatter may say it does not know; it may not print a
 * number that is not one.
 */
export const NON_FINITE = '—'

/**
 * The sign a negative money amount prints: U+2212, a true minus a reader tells from a dash. `Intl`
 * prints an ASCII hyphen, so every money formatter swaps it here.
 */
export const TRUE_MINUS = '\u2212'

/** Options every number/measure formatter accepts. */
/** Every digit a double holds, so two values never print as one: `0.1 + 0.2` still reads `0.3`. */
export const EXACT_DIGITS: Intl.NumberFormatOptions = { maximumSignificantDigits: 15 }

export type LocaleOption = {
  /** BCP-47 tag. Default `en`. */
  locale?: string | undefined
}

/** `Intl` construction is the expensive half of formatting, so instances are memoized per locale. */
const numberCaches = new Map<string, Map<string, Intl.NumberFormat>>()
const dateCaches = new Map<string, Map<string, Intl.DateTimeFormat>>()

/**
 * Cache key: the options' own entries, sorted, joined — no serialization of the whole object per
 * call (a chart formats one label per tick per frame). Option values here are primitives.
 */
function optionsKey(options: object): string {
  let key = ''
  for (const [name, value] of Object.entries(options).sort(([a], [b]) => (a < b ? -1 : 1))) {
    key += `${name}=${String(value)};`
  }
  return key
}

function memoize<T>(
  caches: Map<string, Map<string, T>>,
  locale: string,
  options: object,
  create: () => T,
): T {
  let cache = caches.get(locale)
  if (cache === undefined) {
    cache = new Map()
    caches.set(locale, cache)
  }
  const key = optionsKey(options)
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  const created = create()
  cache.set(key, created)
  return created
}

export function numberFormat(
  locale: string = DEFAULT_LOCALE,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  return memoize(numberCaches, locale, options, () => new Intl.NumberFormat(locale, options))
}

export function dateFormat(
  locale: string = DEFAULT_LOCALE,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  return memoize(dateCaches, locale, options, () =>
    shortSeptember(new Intl.DateTimeFormat(locale, options)),
  )
}

const toShortSeptember = (text: string): string => text.replace(/\bSept\b/g, 'Sep')

/**
 * ICU 72+ writes September as `Sept` in en-GB (and kin) but `Sep` in en-US. One short month form
 * across every basalt date text: an English formatter prints `Sep`, whichever region tag it got.
 * Other languages keep their own abbreviation (`Sept.` in German is correct).
 */
function shortSeptember(formatter: Intl.DateTimeFormat): Intl.DateTimeFormat {
  if (!formatter.resolvedOptions().locale.startsWith('en')) return formatter
  const nativeFormat = formatter.format
  const nativeParts = formatter.formatToParts.bind(formatter)
  const format = (date?: Date | number): string => toShortSeptember(nativeFormat(date))
  const formatToParts = (date?: Date | number): Intl.DateTimeFormatPart[] =>
    nativeParts(date).map((part) =>
      part.type === 'month' ? { ...part, value: toShortSeptember(part.value) } : part,
    )
  const nativeRange = formatter.formatRange.bind(formatter)
  const formatRange = (start: Date | number, end: Date | number): string =>
    toShortSeptember(nativeRange(start, end))
  Object.defineProperties(formatter, {
    format: { value: format },
    formatRange: { value: formatRange },
    formatToParts: { value: formatToParts },
  })
  return formatter
}

/** What every number/measure formatter accepts. */
export type Numeric = number | null | undefined

/** True for a finite number; `null`, `undefined`, `NaN` and `±Infinity` are the inputs every
 * number/measure formatter answers with {@link NON_FINITE}. */
export function isFiniteNumber(value: Numeric): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}
