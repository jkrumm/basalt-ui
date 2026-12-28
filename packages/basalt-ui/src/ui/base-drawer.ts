/**
 * The seam to UI SDK's drawer for code outside `src/ui`: `src/shell` reaches it only through a
 * `ui/base-*` module (docs/v3/ARCHITECTURE.md, the declared L1 exceptions). One module per
 * primitive, none re-exporting another, since a bundler splits by module. Internal: no export.
 */
export { Drawer, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
