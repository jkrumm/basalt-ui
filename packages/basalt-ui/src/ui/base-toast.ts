/**
 * The seam to UI SDK's Toast for code outside `src/ui`: `src/page` reaches it only through a
 * `ui/base-*` module (docs/v3/ARCHITECTURE.md, the declared L1 exceptions). One module per
 * primitive, none re-exporting another, since a bundler splits by module. Internal: no export.
 */
export { createToaster, type ToastData, type ToastType } from '@ui-sdk/react/toast'
