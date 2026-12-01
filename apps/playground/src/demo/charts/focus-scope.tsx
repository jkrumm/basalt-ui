import { ChartCard, Lines, useChartFocus, useFocusScope } from 'basalt-ui/charts'
import type { FocusScope } from 'basalt-ui/charts'
import { Section } from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import type { ReactElement } from 'react'
import { DEMO_SERIES } from '../series'
import { BUSY_JOBS, QUEUE_DAYS, QUEUE_HOURS, QUEUE_PEAK } from '../charts-gallery'
import type { QueueDay, QueueHour } from '../charts-gallery'

const clock = (h: QueueHour): string => `${h.day} ${String(h.hour).padStart(2, '0')}:00`
const c = col<QueueDay>()

/**
 * One focus over a week of hourly queue depth, held by the section in a scope (`useFocusScope`): the
 * section never renders for a hover. The card reads the focus (`useChartFocus(scope)`), and the days
 * table holds each day's hours, so a row lights its hours and an hour lights its row.
 */
export function FocusScopeSection(): ReactElement {
  const scope = useFocusScope(QUEUE_HOURS, {
    announce: (h) => `${clock(h)}: ${h.queued} jobs queued`,
  })
  const table = useDataTable({
    id: 'charts-focus-days',
    label: 'Days',
    columns: [
      c.text('id', { header: 'Day' }),
      c.number('peak', { header: 'Peak queue', unit: 'jobs' }),
      c.number('busy', { header: 'Busy hours', unit: 'h' }),
    ],
    data: QUEUE_DAYS,
    getRowId: (day) => day.id,
    mode: { kind: 'client' },
    bodyRows: QUEUE_DAYS.length,
  })
  return (
    <>
      <QueueCard scope={scope} />
      <Section title="Days">
        <DataTable
          table={table}
          focus={{ focus: scope, holds: (day, hour) => hour.day === day.id }}
        />
      </Section>
      {scope.live}
    </>
  )
}

/** The card that reads the focus: its readout and its line are what a hover renders. */
function QueueCard({ scope }: { scope: FocusScope<QueueHour> }): ReactElement {
  const focus = useChartFocus(scope)
  return (
    <ChartCard
      title="Build queue"
      info={`Jobs waiting at the top of each hour, Nov 23 to 29; busy above ${BUSY_JOBS}`}
      figure={{
        value: QUEUE_PEAK,
        unit: 'jobs at peak',
        period: focus.readout('the week', (h) => `${clock(h)}, ${h.queued} jobs`),
        periodMono: true,
      }}
      chart={(box) => (
        <Lines
          height={box.height}
          label="Queued jobs by hour"
          data={QUEUE_HOURS}
          x={{ value: (h) => h.at }}
          series={[
            {
              key: 'queued',
              label: 'Queued',
              color: DEMO_SERIES.sessions,
              mark: 'line',
              y: (h) => h.queued,
            },
          ]}
          focus={focus}
        />
      )}
    />
  )
}
