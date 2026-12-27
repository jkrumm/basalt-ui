import { createFileRoute } from '@tanstack/react-router'
import { i18n } from '@lingui/core'
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { FormField } from 'basalt-ui/controls'
import { Page, Section } from 'basalt-ui/page'
import { Combobox } from 'basalt-ui/ui/combobox'
import type { ListItems, ListLoader } from 'basalt-ui/ui/combobox'
import { Select } from 'basalt-ui/ui/select'
import { Status } from 'basalt-ui/ui/status'
import { VirtualList } from 'basalt-ui/ui/virtual-list'
import type { ReactElement } from 'react'
import { label } from '../../../demo/i18n'
import { LIST_RECORDS } from '../../../demo/untranslated'
import { useSpecimen } from './-specimen'

type Translate = ReturnType<typeof useLingui>['t']

const regions = (t: Translate): ListItems => [
  {
    label: t(msg`Europe`),
    options: [
      { value: 'fra', label: LIST_RECORDS.frankfurt, hint: 'eu-central-1' },
      { value: 'dub', label: LIST_RECORDS.dublin, hint: 'eu-west-1' },
      { value: 'sto', label: LIST_RECORDS.stockholm, hint: 'eu-north-1' },
    ],
  },
  {
    label: t(msg`Americas`),
    options: [
      { value: 'iad', label: LIST_RECORDS.virginia, hint: 'us-east-1' },
      { value: 'pdx', label: LIST_RECORDS.oregon, hint: 'us-west-2' },
      {
        value: 'gru',
        label: LIST_RECORDS.saoPaulo,
        description: t(msg`Not on your plan`),
        hint: 'sa-east-1',
        disabled: true,
      },
    ],
  },
  {
    label: t(msg`Asia Pacific`),
    options: [
      { value: 'nrt', label: LIST_RECORDS.tokyo, hint: 'ap-northeast-1' },
      { value: 'sin', label: LIST_RECORDS.singapore, hint: 'ap-southeast-1' },
      { value: 'syd', label: LIST_RECORDS.sydney, hint: 'ap-southeast-2' },
    ],
  },
]

const person = (value: string, name: string, description: string) => ({
  value,
  label: name,
  description,
  avatar: { name },
})

const owners = (t: Translate): ListItems => [
  {
    label: t(msg`Agents`),
    options: [
      person('planner', LIST_RECORDS.planner, t(msg`Breaks a goal into steps`)),
      person('reviewer', LIST_RECORDS.reviewer, t(msg`Reads a change before it ships`)),
      person('writer', LIST_RECORDS.writer, t(msg`Drafts release notes`)),
    ],
  },
  {
    label: t(msg`People`),
    options: [
      person('ada', LIST_RECORDS.ada, t(msg`Platform lead`)),
      person('jonas', LIST_RECORDS.jonas, t(msg`Site reliability`)),
      person('mira', LIST_RECORDS.mira, t(msg`Finance`)),
      person('sam', LIST_RECORDS.sam, t(msg`Support`)),
    ],
  },
]

const REPOS = [
  'billing-api',
  'billing-web',
  'checkout',
  'design-system',
  'docs-site',
  'edge-proxy',
  'inventory',
  'mobile-app',
  'notifications',
  'search-indexer',
  'status-page',
  'warehouse-sync',
]

/** A repository's open issue count, in the language the page reads when the answer arrives. */
const issueCount = (count: number) => msg`${plural(count, { one: '# issue', other: '# issues' })}`

/** A server search stand-in: answers after a short wait and stops when the next query aborts it. */
const searchRepos: ListLoader = (query, { signal }) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const needle = query.trim().toLowerCase()
      resolve(
        REPOS.filter((name) => name.includes(needle)).map((name) => ({
          value: name,
          label: name,
          hint: i18n._(issueCount((name.length * 7) % 40)),
        })),
      )
    }, 150)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })

const KINDS = ['Bearing', 'Bolt', 'Bracket', 'Gasket', 'Hinge', 'Spring', 'Valve', 'Washer']

/** Ten thousand parts: the list mounts the rows in view through `VirtualList`. */
const partItems = (t: Translate) =>
  Array.from({ length: 10_000 }, (_, i) => {
    const stock = (i * 37) % 500
    return {
      value: `P-${String(i + 1).padStart(5, '0')}`,
      label: `P-${String(i + 1).padStart(5, '0')} · ${KINDS[i % KINDS.length] ?? 'Part'}`,
      hint: t(msg`${stock} in stock`),
    }
  })

/** Which list the page opens: `?open=region`, `owner`, `repository`, `part` or `reviewers` (one at a time for a shot). */
type OpenList = 'region' | 'owner' | 'repository' | 'part' | 'reviewers'
const OPEN_LISTS: readonly OpenList[] = ['region', 'owner', 'repository', 'part', 'reviewers']

/** Who is busy: the trailing state of a reviewer's row. */
const BUSY = new Set(['reviewer', 'jonas'])

function Lists({ open }: { open: OpenList | undefined }): ReactElement {
  const { t } = useLingui()
  const region = useSpecimen<string | null>('fra')
  const owner = useSpecimen<string | null>('ada')
  const repo = useSpecimen<string | null>(null)
  const part = useSpecimen<string | null>('P-00042')
  const reviewers = useSpecimen<string[]>(['reviewer', 'ada'])
  return (
    <div className="grid max-w-5xl gap-6 @regular:grid-cols-2">
      <FormField
        label={t`Region`}
        description={t`Select with groups, a hint per option and a search field.`}
        field={region}
      >
        {(bind) => (
          <Select
            {...bind}
            aria-label={t`Region`}
            options={regions(t)}
            searchable
            placeholder={t`Choose a region`}
            defaultOpen={open === 'region'}
          />
        )}
      </FormField>
      <FormField
        label={t`Owner`}
        description={t`Grouped faces; a name that is not listed can be added.`}
        field={owner}
      >
        {(bind) => (
          <Combobox
            {...bind}
            aria-label={t`Owner`}
            options={owners(t)}
            placeholder={t`Search people and agents`}
            onCreate={(text) => text.trim().toLowerCase()}
            defaultOpen={open === 'owner'}
          />
        )}
      </FormField>
      <FormField
        label={t`Repository`}
        description={t`Loaded per query; a slow answer never replaces a newer one.`}
        field={repo}
      >
        {(bind) => (
          <Combobox
            {...bind}
            aria-label={t`Repository`}
            options={searchRepos}
            placeholder={t`Search repositories`}
            defaultOpen={open === 'repository'}
          />
        )}
      </FormField>
      <FormField
        label={t`Part`}
        description={t`Ten thousand options; only the rows in view mount.`}
        field={part}
      >
        {(bind) => (
          <Combobox
            {...bind}
            aria-label={t`Part`}
            options={partItems(t)}
            virtual={VirtualList}
            placeholder={t`Search parts`}
            defaultOpen={open === 'part'}
          />
        )}
      </FormField>
      <FormField
        label={t`Reviewers`}
        description={t`Several behind a button, with a state per row and one fixed action.`}
        field={reviewers}
      >
        {(bind) => (
          <Combobox<string, true>
            {...bind}
            aria-label={t`Reviewers`}
            trigger="button"
            multiple
            options={owners(t) as ListItems<string>}
            placeholder={t`No reviewer`}
            trailing={(option) =>
              BUSY.has(option.value) ? (
                <Status tone="warn">{t`busy`}</Status>
              ) : (
                <Status tone="good">{t`free`}</Status>
              )
            }
            footer={{ label: t`Clear the choice`, onSelect: () => reviewers.handleChange([]) }}
            defaultOpen={open === 'reviewers'}
          />
        )}
      </FormField>
    </div>
  )
}

export const Route = createFileRoute('/kit/forms/lists')({
  staticData: { title: label(msg`Option lists`) },
  validateSearch: (raw: Record<string, unknown>): { open?: OpenList } => {
    const open = OPEN_LISTS.find((id) => id === raw['open'])
    return open === undefined ? {} : { open }
  },
  component: ListsRoute,
})

/**
 * The one list engine, a list opened by `?open=`: a grouped Select with a search field, grouped faces with a
 * create row, a list loaded per query and ten thousand windowed rows. Mod+K opens the command
 * palette, which draws the same row at its larger size with the commands grouped.
 */
function ListsRoute(): ReactElement {
  const { t } = useLingui()
  const { open } = Route.useSearch()
  return (
    <Page area="kit-forms-lists">
      <Section
        title={t`Option lists`}
        summary={t`One option row in Select, Combobox and the palette: groups, faces, a loader and ten thousand rows.`}
      >
        <Lists open={open} />
      </Section>
    </Page>
  )
}
