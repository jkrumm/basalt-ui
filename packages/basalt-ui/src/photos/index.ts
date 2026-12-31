/**
 * `basalt-ui/photos` — the parts of a photo library and viewer: `PhotoGrid`, the windowed grid, and the
 * pure half under it (where each photo sits in justified rows or equal columns, which ones to draw, where
 * the keys go and what a click selects), the zoom and pan arithmetic of a stage, the stage itself, and the
 * filmstrip. No peer of its own.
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
export {
  PhotoGrid,
  type PhotoGridControl,
  type PhotoGridProps,
  type PhotoGridWindow,
} from './photo-grid'
export { pick, type PhotoSelection } from './selection'
export { PhotoStrip, type PhotoStripProps } from './photo-strip'
export {
  PhotoStage,
  type PhotoOriginal,
  type PhotoStageControl,
  type PhotoStageFrame,
  type PhotoStageProps,
} from './photo-stage'
export {
  createStageView,
  layoutFrames,
  oneToOneScale,
  wheelFactor,
  type StageContext,
  type StageFrame,
  type StageFrames,
  type StagePoint,
  type StageSize,
  type StageViewController,
  type StageViewState,
} from './stage-view'
