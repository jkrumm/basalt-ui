import { useLingui } from '@lingui/react/macro'
import { ChartCard, CartesianChart, useChartFocus } from 'basalt-ui/charts'
import type { ReactElement } from 'react'
import { REQUESTS } from '../charts-gallery'
import { DEMO_SERIES } from '../series'

/**
 * The canvas path: 5,000 dots, one per request. Past `CANVAS_FROM` one-node marks the chart paints
 * them on a canvas (`data-renderer="canvas"`), so the card stays one chart at any density.
 */
export function DenseRequests(): ReactElement {
  const { t } = useLingui()
  const focus = useChartFocus(REQUESTS, {
    announce: (r) => t`${r.id}: ${r.latency} ms, ${r.errors} % errors`,
  })
  return (
    <ChartCard
      title={t`Do slow requests fail more often?`}
      subtitle={t`latency against error rate, one dot per request`}
      figure={{
        value: REQUESTS.length,
        unit: t`requests`,
        period: focus.readout(t`all requests`, (r) => t`${r.latency} ms, ${r.errors} % errors`),
      }}
      chart={(box) => (
        <CartesianChart
          height={box.height}
          label={t`Error rate against latency for 5,000 requests`}
          data={REQUESTS}
          x={{ value: (r) => r.latency, title: t`Latency, ms` }}
          y={{ format: (v) => `${v}%` }}
          series={[
            {
              mark: 'dot',
              key: 'requests',
              label: t`Requests`,
              color: DEMO_SERIES.sessions,
              y: (r) => r.errors,
            },
          ]}
          focus={focus}
        />
      )}
    />
  )
}
