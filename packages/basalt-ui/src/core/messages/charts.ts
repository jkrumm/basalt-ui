import type { BasaltMessages } from './index'

/** The strings `./charts` prints itself; `charts.unavailable` is the note a failed series' legend entry reads. */
export type ChartsMessages = Record<
  'charts.unavailable' | 'charts.expand' | 'charts.close' | 'charts.csv',
  string
>

export const charts = {
  'charts.unavailable': 'unavailable',
  'charts.expand': 'Expand',
  'charts.close': 'Close',
  'charts.csv': 'Download CSV',
} satisfies Partial<BasaltMessages>
