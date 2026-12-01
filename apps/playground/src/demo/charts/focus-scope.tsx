import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { ChartCard, Lines, useChartFocus, useFocusScope } from 'basalt-ui/charts'
import type { FocusScope } from 'basalt-ui/charts'
import { Section } from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import type { Format } from 'basalt-ui'
import type { ReactElement } from 'react'
import { DEMO_SERIES } from '../series'
import { BUSY_JOBS, QUEUE_DAYS, QUEUE_HOURS, QUEUE_PEAK, queueDayName } from '../charts-gallery'
import type { QueueDay, QueueHour } from '../charts-gallery'

const clock = (f: Format, h: QueueHour): string =>
  `${queueDayName(f, h.at)} ${String(h.hour).padStart(2, '0')}:00`
const c = col<QueueDay>()

/**
 * One focus over a week of hourly queue depth, held by the section in a scope (`useFocusScope`): the
 * section never renders for a hover. The card reads the focus (`useChartFocus(scope)`), and the days
 * table holds each day's hours, so a row lights its hours and an hour lights its row.
 */
export function FocusScopeSection(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const scope = useFocusScope(QUEUE_HOURS, {
    announce: (h) => {
      const when = clock(f, h)
      return t`${when}: ${h.queued} jobs queued`
    },
  })
  const dayLabels = Object.fromEntries(QUEUE_DAYS.map((d) => [d.id, queueDayName(f, d.at)]))
  const table = useDataTable({
    id: 'charts-focus-days',
    label: t`Days`,
    columns: [
      c.text('id', { header: t`Day`, labels: dayLabels }),
      c.number('peak', { header: t`Peak queue`, unit: t`jobs` }),
      c.number('busy', { header: t`Busy hours`, unit: 'h' }),
    ],
    data: QUEUE_DAYS,
    getRowId: (day) => day.id,
    mode: { kind: 'client' },
    bodyRows: QUEUE_DAYS.length,
  })
  return (
    <>
      <QueueCard scope={scope} />
      <Section title={t`Days`}>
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
  const { t } = useLingui()
  const f = useFormat()
  const focus = useChartFocus(scope)
  return (
    <ChartCard
      title={t`Build queue`}
      info={t`Jobs waiting at the top of each hour, Nov 23 to 29; busy above ${BUSY_JOBS}`}
      figure={{
        value: QUEUE_PEAK,
        unit: t`jobs at peak`,
        period: focus.readout(t`the week`, (h) => {
          const when = clock(f, h)
          return t`${when}, ${h.queued} jobs`
        }),
        periodMono: true,
      }}
      chart={(box) => (
        <Lines
          height={box.height}
          label={t`Queued jobs by hour`}
          data={QUEUE_HOURS}
          x={{ value: (h) => h.at }}
          series={[
            {
              key: 'queued',
              label: t`Queued`,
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
