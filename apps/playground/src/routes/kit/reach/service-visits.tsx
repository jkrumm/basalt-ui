/**
 * Who opens it: the operations lead who books the contractors that keep eighteen kitchens open.
 * The question: which kitchens are short of a service this three-week window, and what is due next?
 * The figures that answer: the coverage per kitchen (services covered of contracted, the miss or the next due), sorted worst first, and the day plan of every visit.
 */
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notify, useControl, useFormat } from 'basalt-ui'
import type { IconComponent } from 'basalt-ui'
import { DataPanel } from 'basalt-ui/cards'
import type { LegendEntry } from 'basalt-ui/cards'
import { facetCounts, filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Facts, Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Tone } from 'basalt-ui/table'
import { alpha, BASALT } from 'basalt-ui/tokens'
import { CalendarCheck, CalendarPlus, Check, CircleAlert, Clock, Store } from 'lucide-react'
import type { ReactElement } from 'react'
import {
  AS_OF,
  SERVICE_LABELS,
  SERVICES,
  STATUS_LABELS,
  coverageLine,
  dueVisits,
  windowDays,
  windowEnd,
  windowStart,
} from '../../../demo/reach-service-visits'
import type {
  Day,
  Kitchen,
  ServiceId,
  ServiceState,
  Visit,
  VisitStatus,
} from '../../../demo/reach-service-visits'
import {
  serviceVisitsApi,
  serviceVisitsKey,
  serviceVisitsQuery,
} from '../../../queries/reach-service-visits'

/** The fixed clock the stepper reads, so Today is the data's today in every shot. */
const NOW = Date.parse(`${AS_OF}T12:00:00Z`)

const VISIT: Readonly<Record<VisitStatus, { tone: Tone; icon: IconComponent }>> = {
  missed: { tone: 'bad', icon: CircleAlert },
  awaiting: { tone: 'warn', icon: Clock },
  confirmed: { tone: 'info', icon: CalendarCheck },
  done: { tone: 'good', icon: Check },
}

const STATUS_ORDER: readonly VisitStatus[] = ['missed', 'awaiting', 'confirmed', 'done']

const SEGMENT_TONE: Readonly<Record<ServiceState, Tone>> = {
  missed: 'bad',
  due: 'warn',
  awaiting: 'warn',
  covered: 'good',
}

const STATE_WORD: Readonly<Record<ServiceState, string>> = {
  missed: 'Missed',
  due: 'Due, not booked',
  awaiting: 'Awaiting the crew',
  covered: 'Covered',
}

/** What each coverage segment's tone means; covered draws quiet, as the meter draws its common tone. */
const COVERAGE_LEGEND: readonly LegendEntry[] = [
  {
    key: 'covered',
    label: 'Covered',
    color: { light: alpha(BASALT.good, 0.55), dark: alpha(BASALT.good, 0.55) },
    swatch: 'bar',
  },
  {
    key: 'open',
    label: 'Due or awaiting the crew',
    color: { light: BASALT.warn, dark: BASALT.warn },
    swatch: 'bar',
  },
  { key: 'missed', label: 'Missed', color: { light: BASALT.bad, dark: BASALT.bad }, swatch: 'bar' },
]

/** The visit a day cell draws when two services share the day: the one that needs the reader first. */
const lead = (visits: readonly Visit[]): Visit =>
  visits.toSorted((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))[0] ??
  visits[0]!

const NO_VISITS: readonly Visit[] = []

const visitText = (visits: readonly Visit[]): string =>
  visits.length === 0
    ? 'No visit'
    : visits.map((v) => `${SERVICE_LABELS[v.service]}, ${STATUS_LABELS[v.status]}`).join('; ')

const c = col<Kitchen>()

/** The columns of one window: the day columns are keyed by their place in it, so the ids hold while the headers follow the week. */
function columnsFor(
  days: readonly Day[],
  dayLabel: (iso: string) => string,
  book: (kitchens: readonly Kitchen[]) => void,
) {
  return [
    c.entity('kitchen', { header: 'Kitchen', priority: 1 }),
    c.meter('share', {
      header: 'Coverage',
      info: 'Services covered of those the kitchen contracts: done or confirmed, or not due in this window.',
      max: 1,
      segments: (k) =>
        k.services.map((s) => ({
          label: `${SERVICE_LABELS[s.service]}: ${STATE_WORD[s.state].toLowerCase()}`,
          tone: SEGMENT_TONE[s.state],
        })),
      caption: (k) => `${k.covered}/${k.services.length}`,
      verdict: (k) => coverageLine(k, dayLabel),
      sentence: (k) =>
        `${k.kitchen}: ${k.covered} of ${k.services.length} services covered, ${coverageLine(k, dayLabel)}`,
      card: 'value',
      priority: 1,
    }),
    ...c.run('day', days, {
      key: (d) => String(d.index),
      group: (d) => d.month,
      header: (d) => ({ label: d.date, sub: d.weekday }),
      current: (d) => d.iso === AS_OF,
      column: (id, d) =>
        c.cell(id, {
          value: (k) => k.days[d.index] ?? NO_VISITS,
          // a free day is a value (nothing is planned), so it draws nothing rather than the dash
          absent: () => false,
          text: (visits) => visitText(visits),
          render: (visits) => {
            if (visits.length === 0) return null
            const Icon = VISIT[lead(visits).status].icon
            return (
              // `relative` holds the sr-only label inside the cell; positioned from the shell, it would widen the document.
              <span className="relative inline-flex justify-center" title={visitText(visits)}>
                <Icon aria-hidden="true" size={16} />
                <span className="sr-only">{visitText(visits)}</span>
              </span>
            )
          },
          tint: (visits) => (visits.length === 0 ? 'neutral' : VISIT[lead(visits).status].tone),
          sort: false,
          align: 'center',
          width: 3,
          card: 'detail',
          priority: 3,
        }),
    }),
    c.actions([
      {
        id: 'book',
        label: 'Book due visits',
        icon: CalendarCheck,
        enabled: (k) => dueVisits([k]).length > 0,
        run: (k) => book([k]),
      },
      {
        id: 'copy-manager',
        label: 'Copy manager',
        run: (k) => void navigator.clipboard?.writeText(k.manager),
      },
    ]),
  ]
}

const DAY_LABEL = (iso: string): string => iso
const COLUMNS = columnsFor(windowDays(windowStart('')), DAY_LABEL, () => undefined)

const SERVICE_IDS = SERVICES.map((s) => s.id) as [ServiceId, ...ServiceId[]]

const store = defineControls({
  id: 'reach-service-visits',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(
        c.codec(COLUMNS, { defaults: { sort: [{ id: 'share', desc: false }], pageSize: 10 } }),
      ),
    ),
  },
  widgets: {
    plan: { week: field.string('') },
    visits: {
      q: field.string(''),
      service: field
        .enum(['all', ...SERVICE_IDS], 'all')
        .labels({ all: 'All services', ...SERVICE_LABELS }),
      status: field.multi(STATUS_ORDER, []).labels(STATUS_LABELS),
    },
  },
})

/** A kitchen as the filters show it: the service narrows its visits and its coverage, the status only the visits drawn. */
function narrow(k: Kitchen, service: 'all' | ServiceId, status: readonly VisitStatus[]): Kitchen {
  const keep = (v: Visit) =>
    (service === 'all' || v.service === service) &&
    (status.length === 0 || status.includes(v.status))
  const days: Record<number, readonly Visit[]> = {}
  for (const [index, visits] of Object.entries(k.days)) {
    const kept = visits.filter(keep)
    if (kept.length > 0) days[Number(index)] = kept
  }
  const services = service === 'all' ? k.services : k.services.filter((s) => s.service === service)
  const covered = services.filter((s) => s.state === 'covered').length
  return {
    ...k,
    days,
    services,
    covered,
    share: services.length === 0 ? 1 : covered / services.length,
  }
}

/** The kitchen's manager and its services one per line, the visit that decides each: what the row leaves out. */
function KitchenDetail({
  kitchen,
  day,
}: {
  kitchen: Kitchen
  day: (iso: string) => string
}): ReactElement {
  return (
    <Facts
      rows={[
        { label: 'Manager', value: kitchen.manager },
        ...kitchen.services.map((s) => ({
          label: SERVICE_LABELS[s.service],
          value: s.day === null ? STATE_WORD[s.state] : `${STATE_WORD[s.state]} · ${day(s.day)}`,
        })),
      ]}
    />
  )
}

function ServiceVisitsRoute(): ReactElement {
  const f = useFormat()
  const dayLabel = (iso: string): string => f.date(iso as `${number}-${number}-${number}`, 'day')
  const [week] = useControl(store.widget.plan.week)
  const [q] = useControl(store.widget.visits.q)
  const [service] = useControl(store.widget.visits.service)
  const [status] = useControl(store.widget.visits.status)
  const resetFilters = store.useReset({
    only: [store.widget.visits.q, store.widget.visits.service, store.widget.visits.status],
  })
  const start = windowStart(week)
  const query = shotState(useQuery(serviceVisitsQuery(start)))
  const queryClient = useQueryClient()
  const unbook = useMutation({
    mutationFn: serviceVisitsApi.unbook,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: serviceVisitsKey }),
  })
  const book = useMutation({
    mutationFn: serviceVisitsApi.book,
    onSuccess: async (_done, ids) => {
      await queryClient.invalidateQueries({ queryKey: serviceVisitsKey })
      notify('success', {
        title: `${ids.length} ${ids.length === 1 ? 'visit' : 'visits'} booked`,
        message: "Each one awaits its vendor's confirmation.",
        undo: { revert: () => unbook.mutate(ids) },
      })
    },
  })

  const kitchens = query.data
  const needle = q.trim().toLowerCase()
  const found = (kitchens ?? []).filter(
    (k) =>
      (service === 'all' || k.services.some((s) => s.service === service)) &&
      [k.kitchen, k.manager, ...k.crews].some((text) => text.toLowerCase().includes(needle)),
  )
  const statusFacets = facetCounts(
    found.flatMap((k) => Object.values(narrow(k, service, []).days).flat()),
    (v) => v.status,
  )
  const rows = found.map((k) => narrow(k, service, status))
  const due = kitchens === undefined ? [] : dueVisits(kitchens)
  const bookDue = (chosen: readonly Kitchen[]): void => book.mutate(dueVisits(chosen))
  const columns = columnsFor(windowDays(start), dayLabel, bookDue)

  const table = useDataTable({
    id: 'reach-service-visits',
    label: 'Service visits',
    columns,
    data: kitchens === undefined ? undefined : rows,
    phase: query,
    getRowId: (k) => k.id,
    mode: { kind: 'client' },
    state: store.field.table,
    variant: 'grid',
    phone: 'cards',
    rowHeight: 'comfortable',
    pager: 'pages',
    pageSizes: [10, 20],
    bodyRows: 10,
    selection: {
      bulk: [
        {
          id: 'book',
          label: 'Book due visits',
          run: ({ rows: chosen }) => bookDue(chosen),
        },
      ],
    },
    detailTitle: (k) => k.kitchen,
    detail: (k) => <KitchenDetail kitchen={k} day={dayLabel} />,
  })

  const empty =
    rows.length > 0
      ? null
      : needle !== ''
        ? {
            cause: `No kitchen, manager or crew matches "${q.trim()}".`,
            filtered: { reset: resetFilters },
          }
        : service !== 'all'
          ? {
              cause: `No kitchen contracts ${SERVICE_LABELS[service].toLowerCase()}.`,
              filtered: { reset: resetFilters },
            }
          : {
              cause:
                'No kitchens are on the visit plan yet. Add a kitchen to book its first visit.',
            }

  return (
    <Page area="reach-service-visits">
      <div data-shot="service-visits">
        <DataPanel
          title="Service visits"
          subtitle={[
            `${dayLabel(start)} to ${dayLabel(windowEnd(start))}`,
            kitchens === undefined ? '' : `${kitchens.length} kitchens`,
          ]}
          info="Each day shows its visit: a check is done, a calendar confirmed, a clock awaits the vendor's confirmation, an alert was missed."
          phase={query}
          controls={filterSlot([
            spec(store.widget.plan.week, 'Week', { as: 'date-stepper', unit: 'week', now: NOW }),
          ])}
          actions={[
            { id: 'add-kitchen', label: 'Add kitchen', icon: Store, run: () => undefined },
            {
              id: 'book-all',
              label: 'Book all',
              icon: CalendarCheck,
              enabled: () => due.length > 0 && !book.isPending,
              run: () => book.mutate(due),
            },
            {
              id: 'book-visit',
              label: 'Book visit',
              icon: CalendarPlus,
              primary: true,
              run: () => undefined,
            },
          ]}
          toolbar={filterSlot([
            spec(store.widget.visits.q, 'Search', {
              as: 'search',
              placeholder: 'Kitchen, manager, crew',
            }),
            spec(store.widget.visits.service, 'Service'),
            spec(store.widget.visits.status, 'Status', { facets: statusFacets }),
          ])}
          empty={empty}
          legend={COVERAGE_LEGEND}
          legendAt="foot"
          footer={{ line: 'Coverage draws one segment per contracted service' }}
          bodySize={{ rows: 11 }}
          body={() => <DataTable table={table} />}
        />
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/service-visits')({
  staticData: { title: 'Service visits' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ServiceVisitsRoute,
})
