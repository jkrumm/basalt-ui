import type { Format } from '../format'
import type { SparkThreshold } from '../mark-types'
import type { BasaltMessages } from './index'

/**
 * The words of the marks themselves: sparklines, meters, the focus seam and the chart hosts. A
 * shared area like `common`, referenced from any number of parts, and kept apart from it so a
 * sparkline in a table cell ships these few strings and not the whole shared table.
 *
 * - `mark.chartRole`: the role description of a focus host;
 * - `mark.rangeBetween`: two readings as one range, "low to high";
 * - `mark.warnMark`, `mark.badMark`: what a ring round a timeline span says;
 *   `mark.openFrom`: a span that has not ended;
 * - `mark.noData`, `mark.noValue`: an empty chart's sentence and a gap's spoken value;
 * - `mark.summary`: the sentence a small chart carries; `mark.comparedWith`: a reading beside its
 *   comparison;
 * - `mark.pastRuleFor`, `mark.pastRuleShare`: how long, or in how many samples, a sparkline was past its
 *   threshold, joined to the summary.
 */
export type MarkMessages = Record<
  'mark.chartRole' | 'mark.noData' | 'mark.noValue' | 'mark.warnMark' | 'mark.badMark',
  string
> &
  Record<'mark.openFrom', (f: Format, from: string) => string> &
  Record<'mark.rangeBetween', (f: Format, from: string, to: string) => string> &
  Record<'mark.comparedWith', (f: Format, reading: string, other: string) => string> &
  Record<'mark.summary', (f: Format, lo: string, hi: string, last: string) => string> &
  Record<'mark.pastRuleFor', (f: Format, side: Side, rule: string, spent: string) => string> &
  Record<'mark.pastRuleShare', (f: Format, side: Side, rule: string, share: string) => string>

/** The side of a threshold that breaks it. */
type Side = SparkThreshold['breach']

export const mark = {
  'mark.chartRole': 'chart',
  'mark.noData': 'Nothing measured',
  'mark.noValue': 'no data',
  'mark.warnMark': 'warning',
  'mark.badMark': 'problem',
  'mark.openFrom': (_f, from) => `from ${from}, still open`,
  'mark.rangeBetween': (_f, from, to) => `${from} to ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}, compared with ${other}`,
  'mark.summary': (_f, lo, hi, last) => `Min ${lo}, max ${hi}, last ${last}`,
  'mark.pastRuleFor': (_f, side, rule, spent) =>
    `${side === 'above' ? 'Above' : 'Below'} ${rule} for ${spent}`,
  'mark.pastRuleShare': (_f, side, rule, share) =>
    `${side === 'above' ? 'Above' : 'Below'} ${rule} in ${share} of the samples`,
} satisfies Partial<BasaltMessages>
