import type { GroupRef } from '../tokens/core'

/**
 * The text-safe ink of a series ref: `var(--basalt-app-sessions)` reads `var(--basalt-app-sessions-ink)`, which
 * `tokens:css --extra` writes beside the color. A sheet written before the ink existed leaves the
 * variable unset, and the text keeps the ink it inherits.
 */
export const seriesInk = (series: GroupRef): string => series.replace(/\)$/, '-ink)')
