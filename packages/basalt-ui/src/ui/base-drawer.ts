/**
 * The seam to Base UI's Drawer for code outside `src/ui`: `src/shell` reaches Base UI only through a
 * `ui/base-*` module (docs/v3/ARCHITECTURE.md, the declared L1 exceptions). One module per
 * primitive, none re-exporting another, since a bundler splits by module. Internal: no export.
 */
export { Drawer } from '@base-ui/react/drawer'
