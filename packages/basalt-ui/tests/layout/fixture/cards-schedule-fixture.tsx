/**
 * The `cards-schedule` fixture: `Schedule` from the cards entry, on its own markup with no shell and
 * no provider. The view comes from the URL (`?view=week`, the default, `day` or `month`); the shown
 * day is empty, so today is 2026-11-23. `now` is fixed, so the now line and the past events are stable.
 * `?events=afternoon` draws a week of events from 13:00 to 18:00 with no `scrollTo`, arriving after
 * the mount as a query's do (`?now=<hour>` moves the clock). `?hours=8-18` sets the hours window and
 * `?hourPx=fit` (or a number) the hour height.
 *
 * `?view=month&perDay=n&boxH=px` draws n one-hour events on each day of November in a box px tall.
 *
 * Probes:
 * - 2026-11-23: a cluster of four that overlaps (10:00-11:00, 10:15-10:45, 10:30-12:00, 10:40-10:55),
 *   a lone 14:00-15:00, back-to-back 08:00-08:30 and 08:30-09:00, and a past 07:00-07:15;
 * - 2026-11-25: three that overlap (09:00-10:00, 09:00-09:30, 09:20-11:00).
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { useEffect, useState } from 'react'
import { Schedule } from '../../../src/cards/schedule'
import type { ScheduleEvent, ScheduleView } from '../../../src/cards/schedule'

const NOW = Date.UTC(2026, 10, 23, 9, 30)
const at = (day: number, h: number, m = 0): number => Date.UTC(2026, 10, day, h, m)

const EVENTS: ScheduleEvent[] = [
  { id: 'bearing', title: 'Bearing delivery', start: at(23, 10), end: at(23, 11), tone: 'info' },
  {
    id: 'supplier',
    title: 'Supplier call',
    start: at(23, 10, 15),
    end: at(23, 10, 45),
    tone: 'good',
  },
  { id: 'crate', title: 'Crate handover', start: at(23, 10, 30), end: at(23, 12), tone: 'warn' },
  { id: 'seal', title: 'Seal check', start: at(23, 10, 40), end: at(23, 10, 55), tone: 'bad' },
  { id: 'lunch', title: 'Lunch review', start: at(23, 14), end: at(23, 15), tone: 'accent' },
  { id: 'dock', title: 'Dock opening', start: at(23, 8), end: at(23, 8, 30), tone: 'neutral' },
  {
    id: 'forklift',
    title: 'Forklift briefing',
    start: at(23, 8, 30),
    end: at(23, 9),
    tone: 'good',
  },
  {
    id: 'pickup',
    title: 'Early pickup',
    start: at(23, 7),
    end: at(23, 7, 15),
    tone: 'neutral',
    emphasis: 'outline',
  },
  { id: 'inbound', title: 'Inbound truck', start: at(25, 9), end: at(25, 10), tone: 'warn' },
  { id: 'sample', title: 'Quality sample', start: at(25, 9), end: at(25, 9, 30), tone: 'good' },
  { id: 'visit', title: 'Customer visit', start: at(25, 9, 20), end: at(25, 11), tone: 'accent' },
]

const AFTERNOON: ScheduleEvent[] = [
  { id: 'first', title: 'Afternoon intake', start: at(23, 13), end: at(23, 14) },
  { id: 'last', title: 'Last dispatch', start: at(23, 17), end: at(23, 18) },
]

/** `?perDay=n`: n one-hour events on every day of November, for the month's fit probe. */
function busyDays(perDay: number): ScheduleEvent[] {
  return Array.from({ length: 30 }, (_, i) => i + 1).flatMap((day) =>
    Array.from({ length: perDay }, (_, k) => ({
      id: `busy-${day}-${k}`,
      title: `Visit ${k + 1}`,
      start: at(day, 8 + k),
      end: at(day, 9 + k),
      tone: 'info' as const,
    })),
  )
}

function Fixture(): ReactElement {
  const params = new URLSearchParams(window.location.search)
  const afternoon = params.get('events') === 'afternoon'
  const [loaded, setLoaded] = useState(!afternoon)
  useEffect(() => {
    const arrive = setTimeout(() => setLoaded(true), 0)
    return () => clearTimeout(arrive)
  }, [])
  const requested = params.get('view')
  const initialView: ScheduleView =
    requested === 'day' || requested === 'month' ? requested : 'week'
  const [view, setView] = useState<ScheduleView>(initialView)
  const [date, setDate] = useState('')
  const [from, to] = (params.get('hours') ?? '').split('-').map(Number)
  const hourPx = params.get('hourPx')
  const perDay = params.get('perDay')
  const busy = perDay === null ? null : busyDays(Number(perDay))
  const boxH = Number(params.get('boxH') ?? 900)
  return (
    <main className="p-4">
      <div className="w-full" style={{ height: `${boxH}px` }}>
        <Schedule
          label="Deliveries"
          events={loaded ? (afternoon ? AFTERNOON : (busy ?? EVENTS)) : undefined}
          phase={loaded ? 'ready' : 'loading'}
          now={afternoon ? at(23, Number(params.get('now') ?? 9)) : NOW}
          view={{ useValue: () => [view, setView] }}
          date={{ useValue: () => [date, setDate] }}
          {...(!afternoon && { scrollTo: 7 })}
          {...(from !== undefined && to !== undefined && { hours: [from, to] as const })}
          {...(hourPx !== null && { hourPx: hourPx === 'fit' ? ('fit' as const) : Number(hourPx) })}
        />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
