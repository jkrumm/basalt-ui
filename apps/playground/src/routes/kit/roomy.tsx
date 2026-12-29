import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { LayoutGrid } from 'lucide-react'
import { RowList } from 'basalt-ui/cards'
import { CardGrid, Page, PageSummary, Section } from 'basalt-ui/page'
import { navTarget } from 'basalt-ui/router'
import type { ReactElement } from 'react'
import { DEPLOYS } from '../../demo/deploys'
import { label } from '../../demo/i18n'

// The root turns `roomy` on for this path: the page head, three sections and the 8 to 4 split.
function RoomyRoute(): ReactElement {
  const { t } = useLingui()
  const items = DEPLOYS.map((deploy) => ({
    key: deploy.id,
    label: deploy.service,
    meta: deploy.author,
    value: deploy.version,
  }))
  const live = DEPLOYS.filter((deploy) => deploy.state === 'Live').length
  return (
    <Page area="kit-roomy">
      <PageSummary
        size="page"
        sentence={t`${live} services are live, nothing is broken`}
        facts={[t`Since your last visit at 11:48`]}
        actions={[
          {
            id: 'sections',
            label: t`Section grid`,
            icon: LayoutGrid,
            href: navTarget(linkOptions({ to: '/kit/section-grid' })),
          },
        ]}
      />
      <Section
        title={t`Look at`}
        count={items.length}
        end={<a href="/kit/roomy">{t`All deploys`}</a>}
      >
        <RowList title={t`Deploys`} items={items} />
      </Section>
      <Section title={t`Services`} count={live} summary={t`Newest first`} divided="above">
        <RowList title={t`Live`} bodyRows={3} items={items.slice(0, 3)} />
      </Section>
      <Section title={t`Incidents`} divided="above" end={t`Hover a row to read it`}>
        <CardGrid split="2:1">
          <RowList title={t`Deploys`} items={items.slice(0, 4)} />
          <RowList title={t`Failed`} items={items.slice(4, 6)} />
        </CardGrid>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/roomy')({
  staticData: { title: label(msg`Roomy page`) },
  component: RoomyRoute,
})
