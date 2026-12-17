// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { linearRegressionRowsY } from '@tanstack/charts/regression'
import { CartesianChart, ChartCard, lineY } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:trend-line
export type Month = { at: Date; leads: number }

/** The least-squares line: its value at a month, and its slope per month for the footer. */
export function trendOf<M extends Month>(months: readonly M[]) {
  const fit = { x: (m: M) => m.at, y: (m: M) => m.leads, ci: 0, samples: 2 }
  const [a, b] = linearRegressionRowsY(months, fit)
  if (a === undefined || b === undefined || months.length < 2) return null
  const span = Number(b.x) - Number(a.x)
  const at = (m: M): number => a.y + ((b.y - a.y) * (m.at.getTime() - Number(a.x))) / span
  return { at, perMonth: (b.y - a.y) / (months.length - 1) }
}

/** The trend as a custom series: a legend key, a toggle and a tooltip row of its own. */
export function trendSeries<M extends Month>(at: (m: M) => number, color: SeriesColor): Series<M> {
  return {
    mark: 'custom',
    key: 'trend',
    label: 'Linear trend',
    color,
    swatch: 'line',
    y: at,
    draw: ({ rows, ink }) => [
      lineY(rows, { x: (m) => m.at, y: at, stroke: ink(), strokeDasharray: '4 4' }),
    ],
  }
}
// #endregion

type Colors = { measure: SeriesColor; compare: SeriesColor }
export type LeadMonth = Month & { prior: number }

/** Reference 16: this year's leads with markers and a fade, last year quiet, the trend dashed, its slope in the footer. */
export function LeadsTrend(props: { months: readonly LeadMonth[]; colors: Colors }): ReactElement {
  const { months, colors } = props
  const trend = trendOf(months)
  const total = months.reduce((sum, m) => sum + m.leads, 0)
  const prior = months.reduce((sum, m) => sum + m.prior, 0)
  const series: Series<LeadMonth>[] = [
    {
      mark: 'line',
      key: 'leads',
      label: '2026',
      color: colors.measure,
      y: (m) => m.leads,
      area: 'fade',
      curve: 'monotone',
      getMarker: () => ({}),
    },
    {
      mark: 'line',
      key: 'prior',
      label: '2025',
      color: colors.compare,
      y: (m) => m.prior,
      weight: 'quiet',
      curve: 'monotone',
      getMarker: () => ({ r: 3 }),
    },
  ]
  if (trend !== null) series.push(trendSeries(trend.at, colors.measure))
  const growth = Math.round((total / prior - 1) * 100)
  const slope =
    trend === null
      ? null
      : // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
        { label: 'Linear trend', value: `+${Math.round(trend.perMonth)} a month` }
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Inbound leads"
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      subtitle="per month, against last year"
      figure={{
        value: total,
        // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
        delta: { value: `+${growth}%`, polarity: 'up-good', label: 'vs 2025' },
      }}
      footer={[slope]}
      chart={(box) => (
        <CartesianChart
          // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
          label="Inbound leads per month, 2026 against 2025, with the linear trend"
          data={months}
          x={{ value: (m) => m.at }}
          series={series}
          height={box.height}
        />
      )}
    />
  )
}
