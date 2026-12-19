/**
 * The seam to Base UI's Autocomplete for code outside `src/ui`: `src/core` reaches Base UI only through a
 * `ui/base-*` module (docs/v3/ARCHITECTURE.md, the declared L1 exceptions). One module per
 * primitive, none re-exporting another, since a bundler splits by module. Internal: no export.
 */
export { Autocomplete } from '@base-ui/react/autocomplete'
