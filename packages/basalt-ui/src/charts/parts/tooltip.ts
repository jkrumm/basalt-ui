/** The one date form a tooltip header uses, shared by every surface that states a day. */
import { dateFormat } from '../../format/shared'

const SHORT_DATE: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}

/** `Sep 14, 2026`, read in UTC like the time axis; a dash for an invalid date. */
export function shortDate(date: Date, locale?: string): string {
  return Number.isFinite(date.getTime()) ? dateFormat(locale, SHORT_DATE).format(date) : '–'
}
