import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings `./charts` prints itself. `charts.seriesSummary` is the sentence every chart carries
 * for assistive technology. A failed series' legend note is `common.unavailable`, and the words of
 * the marks themselves are `mark.*`.
 */
export type ChartsMessages = Record<
  | 'charts.csv'
  | 'charts.nothingPlotted'
  | 'charts.loadingChart'
  | 'charts.legend'
  | 'charts.amount'
  | 'charts.extremeHigh'
  | 'charts.extremeLow'
  | 'charts.runningTotal'
  | 'charts.windowStart'
  | 'charts.windowEnd'
  | 'charts.rangeStart'
  | 'charts.rangeEnd'
  | 'charts.compare'
  | 'charts.compareZoom'
  | 'charts.value'
  | 'charts.shareOfSource'
  | 'charts.xHeader',
  string
> &
  Record<'charts.compareMean', (f: Format, value: string) => string> &
  Record<'charts.reduced' | 'charts.rangePoints', (f: Format, points: number) => string> &
  Record<'charts.rangeSpan', (f: Format, from: string, to: string, length: string) => string> &
  Record<'charts.rangeStep', (f: Format, at: string, length: string) => string> &
  Record<
    'charts.expand' | 'charts.windowOf' | 'charts.seriesNoData',
    (f: Format, name: string) => string
  > &
  Record<'charts.seriesCategories', (f: Format, name: string, list: string) => string> &
  Record<'charts.flowOf', (f: Format, from: string, to: string) => string> &
  Record<
    'charts.seriesSummary',
    (f: Format, name: string, lo: string, hi: string, last: string) => string
  >

export const charts = {
  'charts.expand': (_f, title) => (title === '' ? 'Expand' : `Expand ${title}`),
  'charts.csv': 'Download CSV',
  'charts.nothingPlotted': 'Nothing plotted in this range.',
  'charts.loadingChart': 'Loading chart',
  'charts.legend': 'Legend',
  'charts.amount': 'Amount',
  'charts.extremeHigh': 'High',
  'charts.extremeLow': 'Low',
  'charts.runningTotal': 'Running total',
  'charts.windowStart': 'Window start',
  'charts.windowEnd': 'Window end',
  'charts.rangeStart': 'Start of the marked stretch',
  'charts.rangeEnd': 'End of the marked stretch',
  // The stretch a reader marked, as the live region reads it.
  'charts.rangeSpan': (_f, from, to, length) => `${from} to ${to}, ${length}`,
  'charts.rangeStep': (_f, at, length) => `${at}, ${length}`,
  'charts.rangePoints': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'point' : 'points'}`,
  // The read-out of `compare`: its name, one series' mean and the zoom button.
  'charts.compare': 'Change over the marked stretch',
  'charts.compareMean': (_f, value) => `mean ${value}`,
  'charts.compareZoom': 'Zoom',
  'charts.windowOf': (_f, name) => `${name}: window`,
  'charts.value': 'Value',
  // The tooltip of a Sankey flow: its header, then the row that reads its share of the node it leaves.
  'charts.flowOf': (_f, from, to) => `${from} to ${to}`,
  'charts.shareOfSource': 'Share of source',
  'charts.seriesSummary': (_f, name, lo, hi, last) => `${name}: min ${lo}, max ${hi}, last ${last}`,
  'charts.seriesCategories': (_f, name, list) => `${name}: ${list}`,
  'charts.seriesNoData': (_f, name) => `${name}: no data`,
  'charts.xHeader': 'x',
  // The tooltip note of a line drawn as its envelope (`thinLine`): what the picture keeps of the data.
  'charts.reduced': (f, points) =>
    `${f.number(points)} points, drawn as the high and low of each pixel`,
} satisfies Partial<BasaltMessages>
