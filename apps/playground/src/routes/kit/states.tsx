import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useControl } from 'basalt-ui'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { DataPanel, EventList, StepRail } from 'basalt-ui/cards'
import type { CardMenu, FrameHead, Phase, QueryStateLike } from 'basalt-ui/cards'
import { shotState, useConnection, useFreshness } from 'basalt-ui/data'
import { CardGrid, Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { Rocket } from 'lucide-react'
import type { ReactElement } from 'react'
import {
  DEPLOY_STATES,
  DEPLOYS,
  DEPLOYS_NOW,
  INCIDENT_BILLING,
  INCIDENT_SEARCH,
  stepsOf,
} from '../../demo/deploys'
import type { Deploy } from '../../demo/deploys'
import { DeployLists, ServiceNotes } from '../../demo/deploy-menus'
import { useFixture } from '../../demo/fixture'
import { label } from '../../demo/i18n'
import { OVERLAYS } from '../../demo/overlays'
import { deploysQuery } from '../../queries/kit-states'

const store = defineControls({
  id: 'kit-states',
  scope: 'page',
  fields: {
    phase: field.enum(['live', 'loading', 'empty', 'error'], 'live', { history: 'push' }).labels({
      live: label(msg`Loaded`),
      loading: label(msg`Loading`),
      empty: label(msg`Empty`),
      error: label(msg`Failed`),
    }),
  },
})

/** The month's incidents, newest first: both closed. */
const INCIDENTS = [
  {
    id: 'inc-12',
    at: DEPLOYS_NOW - 3 * 86_400_000,
    actor: 'Lin',
    title: INCIDENT_SEARCH,
    chips: ['search'],
  },
  {
    id: 'inc-11',
    at: DEPLOYS_NOW - 9 * 86_400_000,
    actor: 'Ada',
    title: INCIDENT_BILLING,
    chips: ['billing'],
  },
]

const TONES = { Live: 'good', Failed: 'bad', 'Rolled back': 'warn' } as const

const c = col<Deploy>()

/** The newest deploy: the fixture always has one. */
function newest(): Deploy {
  const deploy = DEPLOYS[0]
  if (deploy === undefined) throw new Error('kit/states: no deploy in the fixture')
  return deploy
}
const latest = newest()

function StatesRoute(): ReactElement {
  const { t } = useLingui()
  const result = shotState(useQuery(deploysQuery))
  const [phase] = useControl(store.field.phase)
  const incidents = useFixture(['kit-states', 'incidents'], INCIDENTS, [])
  const connection = useConnection()
  const freshness = useFreshness([deploysQuery.queryKey])
  const rows = phase === 'empty' ? [] : result.data
  /** The phase a tab stands for; `live` is the query's own. */
  const forced: Record<'loading' | 'error', Phase> = {
    loading: 'loading',
    error: { tag: 'error', message: t`The deploy service answered 502 Bad Gateway.` },
  }
  const shown: Phase | QueryStateLike =
    phase === 'live' || phase === 'empty' ? result : forced[phase]
  const { service, version, author } = latest
  /** The last deploy's panel: its head, and the two things a reader does with it. */
  const lastDeploy: FrameHead = {
    title: t`Last deploy`,
    subtitle: t`${service} ${version}, by ${author}`,
    icon: Rocket,
  }
  const lastDeployMenu: CardMenu = [
    {
      id: 'steps',
      label: t`Open in a sheet`,
      run: () => OVERLAYS.open('deploy:steps', { deploy: latest }),
    },
    {
      id: 'rollback',
      label: t`Roll back`,
      run: () => OVERLAYS.open('deploy:rollback', { deploy: latest }),
    },
  ]
  const table = useDataTable({
    id: 'kit-states-deploys',
    label: t`Deploys`,
    columns: [
      c.entity('service', { header: t`Service`, sub: (d) => d.version, subMono: true }),
      c.status('state', {
        header: t`State`,
        options: [...DEPLOY_STATES],
        labels: { Live: t`Live`, Failed: t`Failed`, 'Rolled back': t`Rolled back` },
        tone: (value) => TONES[value as keyof typeof TONES],
      }),
      c.text('author', { header: t`By`, priority: 2 }),
      c.relativeTime('at', { header: t`Deployed` }),
      c.actions([
        {
          id: 'steps',
          label: t`Show steps`,
          run: (d) => OVERLAYS.open('deploy:steps', { deploy: d }),
        },
        {
          id: 'rollback',
          label: t`Roll back`,
          enabled: (d) => d.state === 'Live',
          run: (d) => OVERLAYS.open('deploy:rollback', { deploy: d }),
        },
      ]),
    ],
    data: rows,
    phase: shown,
    empty: { cause: t`Nothing deployed in the last 24 hours. A merge to main starts one.` },
    getRowId: (d) => d.id,
    mode: { kind: 'client' },
    now: DEPLOYS_NOW,
  })
  return (
    <Page area="kit-states">
      <PageBar
        tabs={{ state: store.field.phase, label: t`Phase` }}
        connection={connection}
        refresh={{ scope: 'page', ...freshness.button }}
      />
      <DataTable table={table} />
      <CardGrid min="regular">
        <DataPanel
          {...lastDeploy}
          menu={lastDeployMenu}
          phase={result}
          empty={
            result.data?.length === 0
              ? { cause: t`Nothing deployed yet: a merge to main starts one.` }
              : null
          }
          bodySize={{ height: 336 }}
          body={() => {
            const last = result.data?.[0]
            return last === undefined ? null : (
              <StepRail label={t`Steps of the last deploy`} steps={stepsOf(last, t)} />
            )
          }}
        />
        <EventList
          title={t`Incidents`}
          now={DEPLOYS_NOW}
          phase={incidents}
          empty={
            incidents.data?.length === 0
              ? { cause: t`No incident in 30 days: one opens when a probe fails twice.` }
              : null
          }
          items={incidents.data ?? []}
          actions={[
            {
              id: 'steps',
              label: t`Show the deploy`,
              run: () => OVERLAYS.open('deploy:steps', { deploy: latest }),
            },
            {
              id: 'copy-title',
              label: t`Copy summary`,
              run: (incident) =>
                void navigator.clipboard?.writeText(incident.title ?? incident.body ?? ''),
            },
          ]}
        />
      </CardGrid>
      <CardGrid min="regular">
        <DeployLists />
      </CardGrid>
      <ServiceNotes />
    </Page>
  )
}

export const Route = createFileRoute('/kit/states')({
  staticData: { title: label(msg`States`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: StatesRoute,
})
