/**
 * UI SDK registers `--available-width` and `--available-height` as non-inheriting for the whole page,
 * so a box inside a popup that reads them (a scrolling body, an app's own content) would get none.
 * Registering them first, inheriting, is UI SDK's own way out, and a registration in script cannot be
 * undone by CSS. A call rather than a side-effect import, which a bundler would drop.
 */
export function inheritPopupSizes(): void {
  if (typeof CSS === 'undefined' || !('registerProperty' in CSS)) return
  for (const name of ['--available-width', '--available-height']) {
    try {
      CSS.registerProperty({ name, syntax: '*', inherits: true })
    } catch {
      // Already registered, by an earlier call or by the app.
    }
  }
}
