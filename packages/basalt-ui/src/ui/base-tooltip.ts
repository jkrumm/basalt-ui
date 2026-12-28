/**
 * The seam to UI SDK's Tooltip for code outside `src/ui`: `src/core` reaches it only through a
 * `ui/base-*` module (docs/v3/ARCHITECTURE.md, the declared L1 exceptions). One module per
 * primitive, none re-exporting another, since a bundler splits by module. Internal: no export.
 */
export { Tooltip, TooltipContent } from '@ui-sdk/react/tooltip'
