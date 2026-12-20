// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard, areaY, lineY } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:area-fill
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
// #endregion

/** A leads chart whose area is dotted; the site sheet carries `AREA_FILL_CSS`. */
export function DottedLeads(props: { months: readonly Month[]; color: SeriesColor }): ReactElement {
  const { months, color } = props
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Leads"
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
          label="Leads per month"
          data={months}
          x={{ value: (m) => m.at }}
          series={[patternedArea(color)]}
          height={box.height}
        />
      )}
    />
  )
}
