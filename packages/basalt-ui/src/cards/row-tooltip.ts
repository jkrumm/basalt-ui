/**
 * `RowList`'s lazy chunk. A lazy import of `ui/tooltip` itself merges that module into the first load
 * of an app that also draws `RichTooltip`, which it re-exports.
 */
export { Tooltip } from '../ui/tooltip'
