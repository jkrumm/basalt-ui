import { useFormat } from 'basalt-ui'
import { BandStrip, ChartCard } from 'basalt-ui/charts'
import type { BandSpan, BandStripSeries } from 'basalt-ui/charts'
import type { ReactElement } from 'react'
import { UPTIME } from '../charts-gallery'
import type { UptimeDay, UptimeState } from '../charts-gallery'
import { useFixture } from '../fixture'
import { CALENDAR_SERIES, DEMO_SERIES } from '../series'

const STATES: readonly (BandStripSeries<UptimeDay> & { key: UptimeState })[] = [
  { key: 'up', label: 'Up', color: DEMO_SERIES.signups },
  { key: 'degraded', label: 'Degraded', color: DEMO_SERIES.revenue },
  { key: 'down', label: 'Down', color: DEMO_SERIES.churn },
  { key: 'unmeasured', label: 'Not measured', color: CALENDAR_SERIES.declined },
]
const bandOf = (d: UptimeDay): BandSpan => ({ state: d.state })

/** One state per day, a band per day: a single row of states over time, with no value axis. */
export function UptimeStrip(): ReactElement {
  const f = useFormat()
  const uptime = useFixture(['charts', 'uptime'], UPTIME)
  const rows = uptime.data
  const up =
    rows === undefined ? undefined : rows.filter((d) => d.state === 'up').length / rows.length
  return (
    <ChartCard
      phase={uptime}
      title="Was the API up each day?"
      subtitle="the state of each day over 90 days"
      figure={
        up === undefined
          ? undefined
          : { value: f.percent(up, { digits: 1 }), unit: 'up', period: 'of the last 90 days' }
      }
      chart={(box) =>
        rows === undefined ? null : (
          <BandStrip
            label="Daily state of the API over 90 days: up, degraded, down or not measured"
            data={rows}
            x={{ value: (d) => d.day }}
            height={box.height}
            states={STATES}
            getBand={bandOf}
            absentState="unmeasured"
          />
        )
      }
    />
  )
}
