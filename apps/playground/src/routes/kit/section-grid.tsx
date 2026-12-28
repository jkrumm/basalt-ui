import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { RowList, StatCard } from 'basalt-ui/cards'
import { Page, Section, SectionGrid, SectionGridItem } from 'basalt-ui/page'
import type { ReactElement, ReactNode } from 'react'
import { DEPLOYS, INCIDENT_BILLING, INCIDENT_SEARCH } from '../../demo/deploys'
import { label } from '../../demo/i18n'

type Slot = 'deploys' | 'live' | 'failed' | 'rolledBack' | 'incidents' | 'services' | 'attention'

/** The page as a stored layout would hold it: plain data, in no particular sequence. */
const LAYOUT: readonly { id: Slot; span: number; order: number }[] = [
  { id: 'deploys', span: 8, order: 4 },
  { id: 'live', span: 4, order: 1 },
  { id: 'failed', span: 4, order: 2 },
  { id: 'rolledBack', span: 4, order: 3 },
  { id: 'incidents', span: 4, order: 5 },
  { id: 'services', span: 6, order: 6 },
  { id: 'attention', span: 6, order: 7 },
]

const count = (state: string): number => DEPLOYS.filter((deploy) => deploy.state === state).length

function SectionGridRoute(): ReactElement {
  const { t } = useLingui()
  const sections: Record<Slot, ReactNode> = {
    live: <StatCard title={t`Live`} value={count('Live')} sub={t`deploys today`} />,
    failed: <StatCard title={t`Failed`} value={count('Failed')} sub={t`deploys today`} />,
    rolledBack: (
      <StatCard title={t`Rolled back`} value={count('Rolled back')} sub={t`deploys today`} />
    ),
    deploys: (
      <RowList
        title={t`Deploys`}
        headingLevel={2}
        bodyRows={DEPLOYS.length}
        items={DEPLOYS.map((deploy) => ({
          key: deploy.id,
          label: deploy.service,
          meta: deploy.author,
          value: deploy.version,
        }))}
      />
    ),
    incidents: (
      <RowList
        title={t`Incidents`}
        headingLevel={2}
        items={[INCIDENT_SEARCH, INCIDENT_BILLING].map((summary) => ({
          label: summary,
          labelLines: 'all' as const,
        }))}
      />
    ),
    services: (
      <Section title={t`Services`}>
        <RowList
          title={t`Live`}
          items={DEPLOYS.filter((deploy) => deploy.state === 'Live').map((deploy) => ({
            key: deploy.id,
            label: deploy.service,
            value: deploy.version,
          }))}
        />
      </Section>
    ),
    attention: (
      <Section title={t`Failed`}>
        <RowList
          title={t`Deploys`}
          bodyRows={2}
          items={DEPLOYS.filter((deploy) => deploy.state !== 'Live').map((deploy) => ({
            key: deploy.id,
            label: deploy.service,
            meta: deploy.author,
            value: deploy.version,
          }))}
        />
      </Section>
    ),
  }
  return (
    <Page area="kit-section-grid">
      <SectionGrid>
        {LAYOUT.map(({ id, span, order }) => (
          <SectionGridItem key={id} span={span} order={order}>
            {sections[id]}
          </SectionGridItem>
        ))}
      </SectionGrid>
    </Page>
  )
}

export const Route = createFileRoute('/kit/section-grid')({
  staticData: { title: label(msg`Section grid`) },
  component: SectionGridRoute,
})
