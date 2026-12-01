import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { ChartCard, IntervalTrack, useChartFocus } from 'basalt-ui/charts'
import type { IntervalSeries } from 'basalt-ui/charts'
import { Section } from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'
import { CALENDAR_SERIES } from '../series'
import { AXIS, WORKDAYS, buildWeek, eventsFor } from '../calendar-week'

/** One span of the week: an event, or a day's longest free block, as times on one shared day. */
type Span = {
  id: string
  day: string
  start: Date
  end: Date
  title: string
  kind: 'meeting' | 'focus' | 'personal' | 'declined' | 'free'
  when: string
}

/** Minutes since midnight as a time on one shared (UTC) day, so the axis ticks whole hours. */
const at = (min: number): Date => new Date(Date.UTC(2026, 10, 23, 0, min))
const DOMAIN = [at(AXIS[0]), at(AXIS[1])] as const
const WEEK = buildWeek(eventsFor(undefined))
const c = col<Span>()

const length = (minutes: number): string => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/**
 * The calendar week (its model in `demo/calendar-week`) drawn by the shipped `IntervalTrack`: no
 * hand-drawn mark, no fixed width. The track and the table share one focus.
 */
export function IntervalTrackSection(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const time = (d: Date): string =>
    f.time(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' })
  const clock = (min: number): string => time(at(min))
  const between = (from: number, to: number): string => {
    const start = clock(from)
    const end = clock(to)
    return t`${start} to ${end}`
  }
  const dayKey = (i: number): string => {
    const d = WORKDAYS[i]
    if (d === undefined) return ''
    return `${f.date(new Date(Date.UTC(2026, 10, d.date)), 'weekday', { timeZone: 'UTC' })} ${d.date}`
  }
  const rows = WORKDAYS.map((_, i) => dayKey(i))
  const series: readonly IntervalSeries<Span['kind']>[] = [
    { key: 'meeting', label: t`Meeting`, color: CALENDAR_SERIES.meeting },
    { key: 'focus', label: t`Focus`, color: CALENDAR_SERIES.focus },
    { key: 'personal', label: t`Personal`, color: CALENDAR_SERIES.personal },
    { key: 'declined', label: t`Declined`, color: CALENDAR_SERIES.declined, fill: 'outline' },
    {
      key: 'free',
      label: t`Longest free block`,
      color: { light: BASALT.brand, dark: BASALT.brand },
      fill: 'outline',
      layer: 'back',
    },
  ]
  const freeTitle = (minutes: number): string => {
    const text = length(minutes)
    return t`${text} free`
  }
  const spans: Span[] = WEEK.days.flatMap((d) => [
    ...d.events.map((e): Span => ({
      id: e.id,
      day: dayKey(d.index),
      start: at(e.start),
      end: at(e.end),
      title: e.title,
      kind: e.declined ? 'declined' : e.kind,
      when: between(e.start, e.end),
    })),
    ...(d.longest && d.events.length > 0
      ? [
          {
            id: `free-${d.index}`,
            day: dayKey(d.index),
            start: at(d.longest.from),
            end: at(d.longest.to),
            title: freeTitle(d.longest.to - d.longest.from),
            kind: 'free' as const,
            when: between(d.longest.from, d.longest.to),
          },
        ]
      : []),
  ])
  const focus = useChartFocus(spans, {
    announce: (s) => t`${s.day}, ${s.title}: ${s.when}`,
  })
  const longest = WEEK.longestDay?.longest
  const freeText = longest ? freeTitle(longest.to - longest.from) : t`0 min free`
  const blockText = (index: number, from: number, to: number): string => {
    const day = dayKey(index)
    const when = between(from, to)
    return t`${day} ${when}, longest block`
  }
  const longestText =
    WEEK.longestDay && longest
      ? blockText(WEEK.longestDay.index, longest.from, longest.to)
      : t`No block is free`
  const table = useDataTable({
    id: 'charts-interval-track',
    label: t`Events this week`,
    columns: [
      c.entity('title', { header: t`Event`, sub: (s) => s.day }),
      c.text('when', { header: t`When` }),
      c.text('kind', {
        header: t`Kind`,
        labels: Object.fromEntries(series.map((s) => [s.key, s.label])),
      }),
    ],
    data: spans,
    getRowId: (s) => s.id,
    mode: { kind: 'client' },
    bodyRows: spans.length,
  })
  return (
    <>
      <ChartCard
        title={t`Booked time by workday`}
        info={t`Accepted events inside working hours; the outlined span is each day's longest free block.`}
        figure={{
          value: freeText,
          period: focus.readout(longestText, (s) => t`${s.day} ${s.when}, ${s.title}`),
          periodMono: true,
        }}
        chart={(box) => (
          <IntervalTrack
            height={box.height}
            label={t`Events by workday, 09:00 to 18:00`}
            data={spans}
            rows={rows}
            getRow={(s) => s.day}
            getStart={(s) => s.start}
            getEnd={(s) => s.end}
            series={series}
            getSeries={(s) => s.kind}
            getLabel={(s) => s.title}
            rowExtent={(row) => {
              const d = WORKDAYS[rows.indexOf(row)]
              return d === undefined ? null : [at(d.open), at(d.close)]
            }}
            xDomain={DOMAIN}
            formatX={time}
            focus={focus}
            tooltip={false}
          />
        )}
      />
      <Section title={t`Events`}>
        <div data-shot="events">
          <DataTable table={table} focus={focus} />
        </div>
      </Section>
    </>
  )
}
