/**
 * Who opens it: the operations lead who books the contractors that keep eighteen kitchens open.
 * The question: which kitchens are short of a service this three-week window, and what is due next?
 * The figures that answer: the coverage per kitchen (services covered of contracted, the miss or the next due), sorted worst first, and the day plan of every visit.
 */
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import type { MessageDescriptor } from '@lingui/core'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notify, useControl, useFormat } from 'basalt-ui'
import type { IconComponent, LazyLabel } from 'basalt-ui'
import { DataPanel } from 'basalt-ui/cards'
import type { LegendEntry } from 'basalt-ui/cards'
import { facetCounts, filters, filter } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Facts, Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Tone } from 'basalt-ui/table'
import { alpha, BASALT } from 'basalt-ui/tokens'
import { CalendarCheck, CalendarPlus, Check, CircleAlert, Clock, Store } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../../demo/i18n'
import {
  AS_OF,
  SERVICE_LABELS,
  SERVICE_PHRASE,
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
  Text,
  Visit,
  VisitStatus,
} from '../../../demo/reach-service-visits'
import {
  serviceVisitsApi,
  serviceVisitsKey,
  serviceVisitsQuery,
} from '../../../queries/reach-service-visits'
import { unwired } from '../../../demo/unwired'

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

const STATE_WORD: Readonly<Record<ServiceState, MessageDescriptor>> = {
  missed: msg`Missed`,
  due: msg`Due, not booked`,
  awaiting: msg`Awaiting the crew`,
  covered: msg`Covered`,
}

/** A state as a coverage segment's label names it, mid-line: lowercase. */
const STATE_PHRASE: Readonly<Record<ServiceState, MessageDescriptor>> = {
  missed: msg`missed`,
  due: msg`due, not booked`,
  awaiting: msg`awaiting the crew`,
  covered: msg`covered`,
}

/** What each coverage segment's tone means; covered draws quiet, as the meter draws its common tone. */
const coverageLegend = (t: Text): readonly LegendEntry[] => [
  {
    key: 'covered',
    label: t(msg`Covered`),
    color: { light: alpha(BASALT.good, 0.55), dark: alpha(BASALT.good, 0.55) },
    swatch: 'bar',
  },
  {
    key: 'open',
    label: t(msg`Due or awaiting the crew`),
    color: { light: BASALT.warn, dark: BASALT.warn },
    swatch: 'bar',
  },
  {
    key: 'missed',
    label: t(msg`Missed`),
    color: { light: BASALT.bad, dark: BASALT.bad },
    swatch: 'bar',
  },
]

/** The visit a day cell draws when two services share the day: the one that needs the reader first. */
const lead = (visits: readonly Visit[]): Visit =>
  visits.toSorted((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))[0] ??
  visits[0]!

const NO_VISITS: readonly Visit[] = []

/** The text a day cell names: each visit as its service and status, or a free day. */
const visitText = (visits: readonly Visit[], t: Text): string =>
  visits.length === 0
    ? t(msg`No visit`)
    : visits
        .map((v) => {
          const service = t(SERVICE_LABELS[v.service])
          const status = t(STATUS_LABELS[v.status])
          return t(msg`${service}, ${status}`)
        })
        .join('; ')

const c = col<Kitchen>()

/** The columns of one window: the day columns are keyed by their place in it, so the ids hold while the headers follow the week. */
function columnsFor(
  days: readonly Day[],
  dayLabel: (iso: string) => string,
  book: (kitchens: readonly Kitchen[]) => void,
  t: Text,
) {
  return [
    c.entity('kitchen', { header: label(msg`Kitchen`), priority: 1 }),
    c.meter('share', {
      header: label(msg`Coverage`),
      info: label(
        msg`Services covered of those the kitchen contracts: done or confirmed, or not due in this window.`,
      ),
      max: 1,
      segments: (k) =>
        k.services.map((s) => {
          const service = t(SERVICE_LABELS[s.service])
          const state = t(STATE_PHRASE[s.state])
          return { label: t(msg`${service}: ${state}`), tone: SEGMENT_TONE[s.state] }
        }),
      caption: (k) => `${k.covered}/${k.services.length}`,
      verdict: (k) => coverageLine(k, dayLabel, t),
      sentence: (k) => {
        const kitchen = k.kitchen
        const covered = k.covered
        const total = k.services.length
        const line = coverageLine(k, dayLabel, t)
        return t(msg`${kitchen}: ${covered} of ${total} services covered, ${line}`)
      },
      card: 'value',
      priority: 1,
    }),
    ...c.run('day', days, {
      key: (d) => String(d.index),
      group: (d) => t(d.month),
      header: (d) => ({ label: d.date, sub: t(d.weekday) }),
      current: (d) => d.iso === AS_OF,
      column: (id, d) =>
        c.cell(id, {
          value: (k) => k.days[d.index] ?? NO_VISITS,
          // a free day is a value (nothing is planned), so it draws nothing rather than the dash
          absent: () => false,
          text: (visits) => visitText(visits, t),
          render: (visits) => {
            if (visits.length === 0) return null
            const Icon = VISIT[lead(visits).status].icon
            const text = visitText(visits, t)
            return (
              // `relative` holds the sr-only label inside the cell; positioned from the shell, it would widen the document.
              <span className="relative inline-flex justify-center" title={text}>
                <Icon aria-hidden="true" size={16} />
                <span className="sr-only">{text}</span>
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
        label: label(msg`Book due visits`),
        icon: CalendarCheck,
        enabled: (k) => dueVisits([k]).length > 0,
        run: (k) => book([k]),
      },
      {
        id: 'copy-manager',
        label: label(msg`Copy manager`),
        run: (k) => void navigator.clipboard?.writeText(k.manager),
      },
    ]),
  ]
}

const DAY_LABEL = (iso: string): string => iso
/** The codec reads each column's id, kind and sort defaults; no text is drawn from this list. */
const UNTRANSLATED: Text = () => ''
const COLUMNS = columnsFor(windowDays(windowStart('')), DAY_LABEL, () => undefined, UNTRANSLATED)

const SERVICE_IDS = SERVICES.map((s) => s.id) as [ServiceId, ...ServiceId[]]

const SERVICE_OPTIONS: Record<ServiceId, LazyLabel> = {
  clean: label(SERVICE_LABELS.clean),
  pest: label(SERVICE_LABELS.pest),
  grease: label(SERVICE_LABELS.grease),
  hood: label(SERVICE_LABELS.hood),
  cold: label(SERVICE_LABELS.cold),
  fire: label(SERVICE_LABELS.fire),
}
const STATUS_OPTIONS: Record<VisitStatus, LazyLabel> = {
  missed: label(STATUS_LABELS.missed),
  awaiting: label(STATUS_LABELS.awaiting),
  confirmed: label(STATUS_LABELS.confirmed),
  done: label(STATUS_LABELS.done),
}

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
        .labels({ all: label(msg`All services`), ...SERVICE_OPTIONS }),
      status: field.multi(STATUS_ORDER, []).labels(STATUS_OPTIONS),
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
  const { t } = useLingui()
  return (
    <Facts
      rows={[
        { label: t`Manager`, value: kitchen.manager },
        ...kitchen.services.map((s) => {
          const service = t(SERVICE_LABELS[s.service])
          const state = t(STATE_WORD[s.state])
          if (s.day === null) return { label: service, value: state }
          const due = day(s.day)
          return { label: service, value: t(msg`${state} · ${due}`) }
        }),
      ]}
    />
  )
}

function ServiceVisitsRoute(): ReactElement {
  const { t } = useLingui()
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
      const count = ids.length
      notify('success', {
        title: t`${plural(count, { one: '# visit booked', other: '# visits booked' })}`,
        message: t`Each one awaits its vendor's confirmation.`,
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
  const columns = columnsFor(windowDays(start), dayLabel, bookDue, t)

  const table = useDataTable({
    id: 'reach-service-visits',
    label: t`Service visits`,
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
          label: t`Book due visits`,
          run: ({ rows: chosen }) => bookDue(chosen),
        },
      ],
    },
    detailTitle: (k) => k.kitchen,
    detail: (k) => <KitchenDetail kitchen={k} day={dayLabel} />,
  })

  const search = q.trim()
  const servicePhrase = service === 'all' ? '' : t(SERVICE_PHRASE[service])
  const empty =
    rows.length > 0
      ? null
      : needle !== ''
        ? {
            cause: t`No kitchen, manager or crew matches "${search}".`,
            filtered: { reset: resetFilters },
          }
        : service !== 'all'
          ? {
              cause: t`No kitchen contracts ${servicePhrase}.`,
              filtered: { reset: resetFilters },
            }
          : {
              cause: t`No kitchens are on the visit plan yet. Add a kitchen to book its first visit.`,
            }

  const rangeStart = dayLabel(start)
  const rangeEnd = dayLabel(windowEnd(start))
  const kitchenCount = kitchens?.length ?? 0
  return (
    <Page area="reach-service-visits">
      <div data-shot="service-visits">
        <DataPanel
          title={t`Service visits`}
          subtitle={[
            t`${rangeStart} to ${rangeEnd}`,
            kitchens === undefined ? '' : t`${kitchenCount} kitchens`,
          ]}
          info={t`Each day shows its visit: a check is done, a calendar confirmed, a clock awaits the vendor's confirmation, an alert was missed.`}
          phase={query}
          controls={filters([
            filter(store.widget.plan.week, t`Week`, { as: 'date-stepper', unit: 'week', now: NOW }),
          ])}
          actions={[
            { id: 'add-kitchen', label: t`Add kitchen`, icon: Store, run: unwired },
            {
              id: 'book-all',
              label: t`Book all`,
              icon: CalendarCheck,
              enabled: () => due.length > 0 && !book.isPending,
              run: () => book.mutate(due),
            },
            {
              id: 'book-visit',
              label: t`Book visit`,
              icon: CalendarPlus,
              primary: true,
              run: unwired,
            },
          ]}
          toolbar={filters([
            filter(store.widget.visits.q, t`Search`, {
              as: 'search',
              placeholder: t`Kitchen, manager, crew`,
            }),
            filter(store.widget.visits.service, t`Service`),
            filter(store.widget.visits.status, t`Status`, { facets: statusFacets }),
          ])}
          empty={empty}
          legend={coverageLegend(t)}
          legendAt="foot"
          footer={{ line: t`Coverage draws one segment per contracted service` }}
          bodySize={{ rows: 11 }}
          body={() => <DataTable table={table} />}
        />
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/service-visits')({
  staticData: { title: label(msg`Service visits`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ServiceVisitsRoute,
})
