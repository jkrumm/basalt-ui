/**
 * The `range` a `ChartCard` shares across its panes, and the stretch under the pointer before it is
 * committed, so every pane paints the same one.
 */
import { createContext } from 'react'
import type { ChartRange, ChartStretch } from './contract'
import type { ChartX } from './types'

export type SharedRange = {
  range: ChartRange | undefined
  draft: ChartStretch<ChartX> | null
  setDraft: (draft: ChartStretch<ChartX> | null) => void
}

export const RangeContext = createContext<SharedRange | undefined>(undefined)
