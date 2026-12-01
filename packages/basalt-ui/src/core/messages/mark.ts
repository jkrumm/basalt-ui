import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The words of the marks themselves: sparklines, meters, the focus seam and the chart hosts. A
 * shared area like `common`, referenced from any number of parts, and kept apart from it so a
 * sparkline in a table cell ships these few strings and not the whole shared table.
 *
 * - `mark.chartRole`: the role description of a focus host;
 * - `mark.rangeBetween`: two readings as one range, "low to high";
 * - `mark.noData`, `mark.noValue`: an empty chart's sentence and a gap's spoken value;
 * - `mark.summary`: the sentence a small chart carries; `mark.comparedWith`: a reading beside its
 *   comparison.
 */
export type MarkMessages = Record<'mark.chartRole' | 'mark.noData' | 'mark.noValue', string> &
  Record<'mark.rangeBetween', (f: Format, from: string, to: string) => string> &
  Record<'mark.comparedWith', (f: Format, reading: string, other: string) => string> &
  Record<'mark.summary', (f: Format, lo: string, hi: string, last: string) => string>

export const mark = {
  'mark.chartRole': 'chart',
  'mark.noData': 'No data',
  'mark.noValue': 'no data',
  'mark.rangeBetween': (_f, from, to) => `${from} to ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}, compared with ${other}`,
  'mark.summary': (_f, lo, hi, last) => `Min ${lo}, max ${hi}, last ${last}`,
} satisfies Partial<BasaltMessages>
