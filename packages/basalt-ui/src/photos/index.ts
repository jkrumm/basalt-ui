/**
 * `basalt-ui/photos` — the pure half of a photo grid: where each photo sits (justified rows or equal
 * columns), which ones to draw, where the keys go and what a click selects. No DOM, no React, no peer.
 */
export {
  layoutColumns,
  layoutRows,
  revealTop,
  step,
  windowOf,
  type ColumnsOptions,
  type GridGroup,
  type GridPhoto,
  type PhotoHeader,
  type PhotoLayout,
  type PhotoStep,
  type RowsOptions,
} from './layout'
export { pick, type PhotoSelection } from './selection'
