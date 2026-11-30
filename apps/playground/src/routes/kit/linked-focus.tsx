import { createFileRoute } from '@tanstack/react-router'
import { DataPanel } from 'basalt-ui/cards'
import { CartesianChart, ChartCard, useChartFocus, useFocusScope } from 'basalt-ui/charts'
import type { FocusScope } from 'basalt-ui/charts'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import type { CSSProperties, ReactElement } from 'react'
import { DEMO_SERIES } from '../../demo/series'

/** One hour of a week of CI: the jobs waiting at the top of the hour. */
type Hour = { id: string; day: string; hour: number; at: Date; queued: number }
/** One day of the table: its peak, its busy hours and the indexes of its hours in `HOURS`. */
type Day = { id: string; peak: number; busy: number; hours: readonly number[] }

const DAYS = ['Mon 23', 'Tue 24', 'Wed 25', 'Thu 26', 'Fri 27', 'Sat 28', 'Sun 29'] as const
/** An hour with more jobs waiting than this is busy. */
const BUSY = 40
const HOURS: readonly Hour[] = DAYS.flatMap((day, d) =>
  Array.from({ length: 24 }, (_, h): Hour => {
    const swing = d < 5 ? 30 : 8
    const queued = Math.round(
      18 + swing * Math.max(0, Math.sin(((h - 7) / 12) * Math.PI)) + ((d * 7 + h * 3) % 9),
    )
    return { id: `${d}-${h}`, day, hour: h, at: new Date(Date.UTC(2026, 10, 23 + d, h)), queued }
  }),
)
const queuedAt = (i: number): number => HOURS[i]?.queued ?? 0
const DAY_ROWS: readonly Day[] = DAYS.map((day, d) => {
  const hours = Array.from({ length: 24 }, (_, h) => d * 24 + h)
  return {
    id: day,
    peak: Math.max(...hours.map(queuedAt)),
    busy: hours.filter((i) => queuedAt(i) > BUSY).length,
    hours,
  }
})
const PEAK = Math.max(...HOURS.map((h) => h.queued))
const clock = (h: Hour): string => `${h.day} ${String(h.hour).padStart(2, '0')}:00`
const tone = (i: number): string => (queuedAt(i) > BUSY ? BASALT.warn : BASALT.inkFaint)
const c = col<Day>()

export const Route = createFileRoute('/kit/linked-focus')({
  staticData: { title: 'Linked focus' },
  component: LinkedFocusRoute,
})

/**
 * One focus over a week of hourly queue depth, held by the page in a scope (`useFocusScope`): the
 * page never renders for a hover. The card that reads the readout subscribes (`useChartFocus(scope)`),
 * the table's day rows hold their hours, and two parts of the page's own join through `scope.item(i)`:
 * a cell of the table that draws its day's 24 hours, and a strip of every hour in the week.
 */
function LinkedFocusRoute(): ReactElement {
  const scope = useFocusScope(HOURS, {
    announce: (h) => `${clock(h)}: ${h.queued} jobs queued`,
  })
  const table = useDataTable({
    id: 'kit-linked-focus',
    label: 'Days',
    columns: [
      c.text('id', { header: 'Day' }),
      c.number('peak', { header: 'Peak queue', unit: 'jobs' }),
      c.number('busy', { header: 'Busy hours', unit: 'h' }),
      c.cell('hours', {
        header: 'By hour',
        value: (day) => day.busy,
        text: (busy) => `${busy} busy hours`,
        // An own cell joins the focus: each hour of the day is a mark on the scope.
        render: (_busy, day) => <DayHours scope={scope} day={day} />,
        card: 'meta',
        priority: 2,
        width: 26,
      }),
    ],
    data: DAY_ROWS,
    getRowId: (day) => day.id,
    mode: { kind: 'client' },
    bodyRows: DAY_ROWS.length,
  })
  return (
    <Page area="kit-linked-focus">
      <PageBar title="Linked focus" />
      <QueueCard scope={scope} />
      <DataPanel
        title="Every hour"
        subtitle={`Over ${BUSY} jobs waiting in the warn tone`}
        bodySize={{ rows: 2 }}
        body={() => <WeekStrip scope={scope} />}
      />
      <Section title="Days">
        <DataTable
          table={table}
          focus={{ focus: scope, holds: (day, hour) => hour.day === day.id }}
        />
      </Section>
      {scope.live}
    </Page>
  )
}

/** The card that reads the focus: its readout and its chart are what a hover renders. */
function QueueCard({ scope }: { scope: FocusScope<Hour> }): ReactElement {
  const focus = useChartFocus(scope)
  return (
    <ChartCard
      title="Build queue"
      info="Jobs waiting at the top of each hour, Nov 23 to 29"
      figure={{
        value: PEAK,
        unit: 'jobs at peak',
        period: focus.readout('the week', (h) => `${clock(h)}, ${h.queued} jobs`),
        periodMono: true,
      }}
      chart={(box) => (
        <CartesianChart
          height={box.height}
          label="Queued jobs by hour"
          data={HOURS}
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

/** A table cell of the page's own: one mark per hour of the day, each on the scope. */
function DayHours({ scope, day }: { scope: FocusScope<Hour>; day: Day }): ReactElement {
  return (
    <span className="flex h-4 w-full items-stretch gap-px">
      {day.hours.map((i) => (
        <span
          key={i}
          {...scope.item(i)}
          className="flex-1 bg-(--hour)"
          style={{ '--hour': tone(i) } as CSSProperties}
        />
      ))}
    </span>
  )
}

/** A hand-drawn mark of the page's own: every hour of the week as a bar, one tab stop for the strip. */
function WeekStrip({ scope }: { scope: FocusScope<Hour> }): ReactElement {
  return (
    <div
      {...scope.target}
      aria-label="Queued jobs by hour, all week"
      className="flex h-full items-end gap-px"
    >
      {HOURS.map((h, i) => (
        <div
          key={h.id}
          {...scope.item(i)}
          className="h-(--height) flex-1 bg-(--hour)"
          style={{ '--height': `${(h.queued / PEAK) * 100}%`, '--hour': tone(i) } as CSSProperties}
        />
      ))}
    </div>
  )
}
