---
name: area-fill
use-when: a chart's area filled with dots or stripes instead of a flat tint, on a site
---

The engine has no pattern fill, so the area is a custom series and the look is a mask: `mark-dots` or `mark-hatch` from `basalt-ui/static.css`, the sheet of a site, cut the area the series fills. An app has no such sheet and keeps `area: 'fade'`.

`areaY` takes no class, but its `id` becomes the `data-ts-key` of the group that holds the area's path. One rule in the site's stylesheet selects that group by the key and `@apply`s the utility; select the group, not the path inside it, so the mask is cut once.

The area is filled with `ink()`, the series color, and the mask only removes paint: no color is added. The line stays whole above it. A browser without `mask-image` shows the flat fill.

```tsx
import { areaY, lineY } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'

export type Month = { at: Date; leads: number }

/** The area as a custom series: the engine writes the id `leads-area` as the key of the area's group. */
export function patternedArea(color: SeriesColor): Series<Month> {
  return {
    mark: 'custom',
    key: 'leads',
    label: 'Leads',
    color,
    swatch: 'band',
    y: (m) => m.leads,
    draw: ({ rows, ink }) => [
      areaY(rows, { id: 'leads-area', x: (m) => m.at, y1: 0, y2: (m) => m.leads, fill: ink() }),
      lineY(rows, { x: (m) => m.at, y: (m) => m.leads, stroke: ink() }),
    ],
  }
}

/** The site's stylesheet: the group is cut into dots (`mark-hatch` for stripes). */
export const AREA_FILL_CSS = `g[data-ts-key='leads-area'] {
  @apply mark-dots;
}`
```
