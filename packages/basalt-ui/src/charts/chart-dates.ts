/**
 * The chart layer's one date form: the axis's day labels, the tooltip header and a sparkline's
 * readout all go through here with the provider's locale (`en` when none is given), so no card
 * mixes two orders: `04.10` ticks under a `Sat, Oct 10, 2026` header under a `3 Oct` fact. Every
 * read is UTC, like the time scale that placed the ticks.
 */
import { dateFormat } from '../format/shared'

const utcFormat = (options: Intl.DateTimeFormatOptions, d: Date, locale?: string): string =>
  dateFormat(locale, { ...options, timeZone: 'UTC' }).format(d)

/** An axis tick's day: `4 Oct` (the page locale's own order). */
export const axisDay = (d: Date, locale?: string): string =>
  utcFormat({ day: 'numeric', month: 'short' }, d, locale)

/** {@link axisDay} with a two-digit year. */
export const axisDayYear = (d: Date, locale?: string): string =>
  utcFormat({ day: 'numeric', month: 'short', year: '2-digit' }, d, locale)

export const monthName = (d: Date, locale?: string): string =>
  utcFormat({ month: 'short' }, d, locale)

/** The tooltip header's date: weekday, day, month and year. */
export const headerDay = (d: Date, locale?: string): string =>
  utcFormat({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, d, locale)

/** A day written out for a readout (`12 Oct`): the same format as an axis tick. */
export const readoutDay = axisDay

/** A clock time for a readout, `HH:MM` in the page locale's digits. */
export const readoutClock = (d: Date, locale?: string): string =>
  utcFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, d, locale)

/** An instant's clock time to the last unit it has: `HH:MM`, then seconds and milliseconds. */
export const exactClock = (d: Date, locale?: string): string => {
  const millis = d.getUTCMilliseconds() !== 0
  return utcFormat(
    {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      ...((millis || d.getUTCSeconds() !== 0) && { second: '2-digit' }),
      ...(millis && { fractionalSecondDigits: 3 }),
    },
    d,
    locale,
  )
}
