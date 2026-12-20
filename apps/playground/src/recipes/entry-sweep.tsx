// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import type { SeriesColor } from 'basalt-ui/charts'
import type { ReactElement, ReactNode } from 'react'

// #region recipe:entry-sweep
/** A site's chart draws in from the left once: the wrapper takes `chart-draw` from `basalt-ui/static.css`. */
export function SweptChart(props: { children: ReactNode }): ReactElement {
  return <div className="chart-draw">{props.children}</div>
}
// #endregion

export type Month = { at: Date; leads: number }

/** A leads line inside the sweep. */
export function SweptLeads(props: { months: readonly Month[]; color: SeriesColor }): ReactElement {
  const { months, color } = props
  return (
    <SweptChart>
      <ChartCard
        // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
        title="Leads"
        chart={(box) => (
          <CartesianChart
            // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
            label="Leads per month"
            data={months}
            x={{ value: (m) => m.at }}
            series={[
              // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
              { mark: 'line', key: 'leads', label: 'Leads', color, y: (m) => m.leads },
            ]}
            height={box.height}
          />
        )}
      />
    </SweptChart>
  )
}
