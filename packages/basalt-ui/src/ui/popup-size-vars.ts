/**
 * UI SDK registers `--available-width` and `--available-height` as non-inheriting for the whole page,
 * and a Base UI popup reads them inherited from its positioner: every one would lose its height
 * limit. Registering them first, inheriting, is UI SDK's own way out, and a registration in script
 * cannot be undone by CSS. A call rather than a side-effect import, which a bundler would drop.
 * Goes with the last Base UI popup.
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
