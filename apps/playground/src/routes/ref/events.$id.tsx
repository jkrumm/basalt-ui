import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { EmptyState, Page, PageBar } from 'basalt-ui/page'
import { navTarget } from 'basalt-ui/router'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { visitOf } from '../../demo/ref-schedule'
import { VisitFacts } from '../../demo/ref-visit'

export const Route = createFileRoute('/ref/events/$id')({
  staticData: { title: label(msg`Schedule entry`) },
  component: EventRoute,
})

/** A schedule entry's own page: the full view of what the peek shows beside the schedule. */
function EventRoute(): ReactElement {
  const { t } = useLingui()
  const { id } = Route.useParams()
  const visit = visitOf(id)
  const parent = { label: t`Schedule`, href: navTarget(linkOptions({ to: '/ref/schedule' })) }
  if (visit === undefined) {
    return (
      <Page area="ref-event">
        <PageBar title={t`Entry`} parent={parent} />
        <EmptyState cause={t`No schedule entry has the id ${id}.`} />
      </Page>
    )
  }
  return (
    <Page area="ref-event">
      <PageBar title={visit.title} parent={parent} />
      <VisitFacts visit={visit} />
    </Page>
  )
}
