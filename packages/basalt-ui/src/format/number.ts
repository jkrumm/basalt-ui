/**
 * Compact numbers, the chart layer's default axis format. Everything else a number can be (grouped,
 * percent, money) is `createFormat` and `useFormat`.
 */
import { isFiniteNumber, NON_FINITE, numberFormat } from './shared'
import type { LocaleOption, Numeric } from './shared'

export type { LocaleOption }
export { NON_FINITE }

/** The compact `K` suffix, matched only where it follows the digits it qualifies — so a currency
 * prefix that happens to contain one (`HK$`) survives the lowercasing. */
const COMPACT_K = /(\d\s?)K/

export type CompactOptions = LocaleOption & {
  /** Fraction digits on the compacted number. Default 1 (`1.2k`, `3.4M`). */
  digits?: number
}

/**
 * Compact notation: `1.2k`, `3.4M`, `-820`. The axis formatter for any count whose range spans
 * more than three digits.
 *
 * Note `Intl`'s compact notation is LOCALE text, not a suffix table: `en` gives `1.2K`, and this
 * lowercases the `K` to match the package's own numeral style while leaving every other locale's
 * word (`1,2 Mio.`) untouched.
 */
export function compact(value: Numeric, options: CompactOptions = {}): string {
  if (!isFiniteNumber(value)) return NON_FINITE
  const { digits = 1, locale } = options
  return numberFormat(locale, {
    // `negative` hides the sign of `-0` and of a negative that rounds to zero.
    signDisplay: 'negative',
    notation: 'compact',
    compactDisplay: 'short',
    maximumFractionDigits: digits,
  })
    .format(value)
    .replace(COMPACT_K, '$1k')
}
