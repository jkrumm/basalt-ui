/**
 * The y gutter the panes of one card share (`v3-expr-18-kit-fixes` 10, n91): each pane reports the left
 * margin its own tick labels need now, the card holds the widest, and a pane whose page set no `y.gutter`
 * locks it as its left margin, so the x ticks of every pane stand on one pixel column. A page's own `y.gutter` wins and
 * is neither read nor reported. Internal: no barrel exports it.
 */
import { createContext } from 'react'

export type PaneGutter = {
  /** The widest of the panes' current needs, px; `undefined` until a pane has been laid out. */
  gutter: number | undefined
  /** The left margin one pane's labels need, px; `undefined` takes the pane out. */
  report: (pane: string, left: number | undefined) => void
}

export const PaneGutterContext = createContext<PaneGutter | undefined>(undefined)
