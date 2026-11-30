import type { Format } from '../format'
import type { BasaltMessages } from './index'

/** The strings `./charts` prints itself; `charts.unavailable` is the note a failed series' legend entry reads. */
export type ChartsMessages = Record<
  'charts.unavailable' | 'charts.expand' | 'charts.close' | 'charts.csv',
  string
> &
  Record<'charts.reduced', (f: Format, points: number) => string>

export const charts = {
  'charts.unavailable': 'unavailable',
  'charts.expand': 'Expand',
  'charts.close': 'Close',
  'charts.csv': 'Download CSV',
  // The tooltip note of a line drawn as its envelope (`thinLine`): what the picture keeps of the data.
  'charts.reduced': (f, points) =>
    `${f.number(points)} points, drawn as the high and low of each pixel`,
} satisfies Partial<BasaltMessages>
