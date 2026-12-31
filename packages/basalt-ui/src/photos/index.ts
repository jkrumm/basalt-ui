/**
 * `basalt-ui/photos` — the parts of a photo library and viewer: where each photo of a grid sits
 * (justified rows or equal columns), which ones to draw, where the keys go and what a click selects,
 * the zoom and pan arithmetic of a stage, the stage itself, and the filmstrip. No peer.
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
