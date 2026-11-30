import type { Format } from '../format'
import type { BasaltMessages } from './index'

/** The strings `./charts` prints itself; `charts.unavailable` is the note a failed series' legend entry reads. */
export type ChartsMessages = Record<
  'charts.unavailable' | 'charts.expand' | 'charts.close' | 'charts.csv' | 'charts.drawn',
  string
> &
  Record<'charts.reduced', (f: Format, points: number) => string>

export const charts = {
  'charts.unavailable': 'unavailable',
  'charts.expand': 'Expand',
  'charts.close': 'Close',
  'charts.csv': 'Download CSV',
  // The tooltip row of a line drawn as its envelope (`thinLine`): what the picture keeps of the data.
  'charts.drawn': 'Drawn',
  'charts.reduced': (f, points) => `high and low per pixel of ${f.number(points)} points`,
} satisfies Partial<BasaltMessages>
