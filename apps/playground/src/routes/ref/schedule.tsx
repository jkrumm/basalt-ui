import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useFormat, useControl } from 'basalt-ui'
import { EventList, Schedule } from 'basalt-ui/cards'
import { useChartFocus } from 'basalt-ui/charts'
import { shotState } from 'basalt-ui/data'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field, navTarget } from 'basalt-ui/router'
import { Calendar } from 'basalt-ui/ui/calendar'
import { Truck } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { TODAY } from '../../demo/ref-inventory'
import { VISIT_LABELS, visitsShown } from '../../demo/ref-schedule'
import { visitsQuery } from '../../queries/ref-schedule'
import type { Visit } from '../../demo/ref-schedule'

/** The view and the shown day live in the address: a shared link opens the same week. */
const store = defineControls({
  id: 'ref-schedule',
  scope: 'page',
  fields: {
    view: field
      .enum(['week', 'month', 'day'], 'week')
      .labels({ week: label(msg`Week`), month: label(msg`Month`), day: label(msg`Day`) }),
    date: field.string(''),
  },
})

const LIST_TITLE = { day: msg`This day`, week: msg`This week`, month: msg`This month` } as const

const visitLink = (v: Visit) =>
  navTarget(linkOptions({ to: '/ref/events/$id', params: { id: v.id } }))

/**
 * The reference schedule: the inventory's deliveries and supplier calls by the week, the month or
 * the day, with the mini month and the shown entries as a list in the rail beside the grid. The two share
 * one focus: pointing at an entry marks it in both and a click pins it until the next click or
 * Escape. An entry is a record link, so the app's peek opens it and the address holds it.
 */
function ScheduleRoute(): ReactElement {
  const { t } = useLingui()
  const query = shotState(useQuery(visitsQuery))
  const f = useFormat()
  const [view] = useControl(store.field.view)
  const [date] = useControl(store.field.date)
  const shown = visitsShown(query.data ?? [], view, date)
  const focus = useChartFocus(query.data, {
    announce: (v) => `${v.title}, ${f.date(v.start, 'weekday')} ${f.time(v.start)}`,
    pinBy: (v) => v.id,
  })
  return (
    <Page area="ref-schedule" fill>
      <PageBar
        actions={[
          {
            id: 'new',
            label: t`Book delivery`,
            icon: Truck,
            primary: true,
            // oxlint-disable-next-line basalt/inert-control -- reference page with no booking flow behind it; no basalt-ui gap
            onClick: () => undefined,
          },
        ]}
      />
      <div data-shot="schedule" className="flex min-h-0 flex-1 flex-col">
        <Schedule
          label={t`Deliveries and supplier calls`}
          events={query.data}
          phase={query}
          view={store.field.view}
          date={store.field.date}
          href={visitLink}
          actions={[
            {
              id: 'copy-title',
              label: t`Copy summary`,
              run: (visit) => void navigator.clipboard?.writeText(visit.title),
            },
          ]}
          onSlot={() => undefined}
          focus={focus}
          rail={{
            month: Calendar,
            upNext: 0,
            content: (
              <EventList
                title={t(LIST_TITLE[view])}
                items={shown.map((v) => ({
                  id: v.id,
                  at: v.start,
                  title: v.title,
                  chips: [t(VISIT_LABELS[v.kind])],
                }))}
                phase={query}
                focus={focus}
                actions={[
                  {
                    id: 'copy-title',
                    label: t`Copy summary`,
                    run: (entry) =>
                      void navigator.clipboard?.writeText(entry.title ?? entry.body ?? ''),
                  },
                ]}
                pageSize={150}
                bodyRows={10}
                now={TODAY}
              />
            ),
          }}
          now={TODAY}
        />
        {focus.live}
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/ref/schedule')({
  staticData: { title: label(msg`Schedule`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ScheduleRoute,
})
