import type { GroupRef } from '../tokens/core'

/**
 * The text-safe ink of a series ref: `var(--basalt-app-sessions)` reads `var(--basalt-app-sessions-ink)`, which
 * `tokens:css --extra` writes beside the color. A sheet written before the ink existed leaves the
 * variable unset, and the text keeps the ink it inherits. A `SiteBand` that swaps the surface
 * (`inverted`, `night`, `brand`) sets `--basalt-ink-figure` to its own ink: the series ink is solved for the
 * page's scheme alone.
 */
export const seriesInk = (series: GroupRef): string =>
  `var(--basalt-ink-figure, ${series.replace(/\)$/, '-ink)')})`
