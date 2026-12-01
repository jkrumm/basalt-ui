/**
 * Who opens it: an account executive choosing whom to call this week from the companies that fit the profile.
 * The question: which companies show buying intent, and which of them nobody owns yet?
 * The figures that answer: the intent split (high, medium, low, each with its share and its unassigned count) and, per company, its intent score, headcount growth, status and owner.
 */
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notify, useControl, useFormat } from 'basalt-ui'
import type { IconComponent } from 'basalt-ui'
import { DataPanel, frameTiles } from 'basalt-ui/cards'
import { facetCounts, filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Facts, Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Tone } from 'basalt-ui/table'
import {
  ArrowLeftRight,
  BadgeCheck,
  Ban,
  Code,
  Factory,
  HeartPulse,
  Landmark,
  Megaphone,
  Plus,
  ShoppingBag,
  Truck,
  UserCheck,
} from 'lucide-react'
import type { ReactElement } from 'react'
import {
  INDUSTRY_LABELS,
  INTENT_LABELS,
  INTENTS,
  ME,
  OWNERS,
  STATUS_LABELS,
  STATUSES,
  intentOf,
} from '../../../demo/reach-prospects'
import type { Industry, Intent, Owner, Prospect, Status } from '../../../demo/reach-prospects'
import { prospectsApi, prospectsKey, prospectsQuery } from '../../../queries/reach-prospects'

const INDUSTRY_ICON: Readonly<Record<Industry, IconComponent>> = {
  manufacturing: Factory,
  healthcare: HeartPulse,
  retail: ShoppingBag,
  logistics: Truck,
  software: Code,
  finance: Landmark,
  marketing: Megaphone,
}

const INTENT_TONE: Readonly<Record<Intent, Tone>> = { high: 'good', medium: 'warn', low: 'bad' }
const INTENT_WORD: Readonly<Record<Intent, string>> = { high: 'High', medium: 'Medium', low: 'Low' }

/** Qualified and disqualified are the verdicts; new is the one waiting for a first look; the rest are work in progress. */
const STATUS_TONE: Readonly<Record<Status, Tone>> = {
  new: 'info',
  researching: 'neutral',
  contacted: 'neutral',
  qualified: 'good',
  disqualified: 'bad',
}

const percent = (fraction: number): string =>
  `${fraction > 0 ? '+' : ''}${Math.round(fraction * 100)}%`

type Writes = {
  assign: (rows: readonly Prospect[], owner: Owner) => void
  setStatus: (rows: readonly Prospect[], status: Status) => void
}

const c = col<Prospect>()

/** The columns, a function of the writes the owner cell and the row actions make; called once at module scope for the codec. */
function columnsFor({ assign, setStatus }: Writes) {
  return [
    c.entity('company', {
      header: 'Company',
      icon: (p) => INDUSTRY_ICON[p.industry],
      priority: 1,
    }),
    c.text('industry', {
      header: 'Industry',
      labels: INDUSTRY_LABELS,
      filter: 'text',
      priority: 2,
    }),
    c.spark('growth', {
      header: 'Growth',
      info: 'Month-end headcount over the last six months, and its change.',
      points: (p) => p.headcount,
      delta: (p) => ({ value: percent(p.growth), polarity: 'up-good' }),
      sentence: (p) =>
        `Headcount by month, ${p.headcount[0] ?? p.size} six months ago, ${p.size} now`,
      priority: 2,
    }),
    c.number('size', { header: 'Employees', card: 'detail', priority: 3 }),
    c.meter('score', {
      header: 'Intent',
      info: 'Buying intent from 0 to 100, scored from the signals: high from 65, medium from 40.',
      max: 100,
      tone: (score) => INTENT_TONE[intentOf(score)],
      format: (score) => `${score} ${INTENT_WORD[intentOf(score)]}`,
      sentence: (p) => `Intent ${p.score} of 100, ${INTENT_WORD[p.intent]}`,
      card: 'value',
      priority: 1,
    }),
    c.number('contacts', { header: 'Contacts', card: 'detail', priority: 3 }),
    c.status('status', {
      header: 'Status',
      options: STATUSES,
      labels: STATUS_LABELS,
      tone: (status) => STATUS_TONE[status],
      filter: 'multi',
      priority: 2,
    }),
    c.select('owner', {
      header: 'Owner',
      options: OWNERS,
      label: (p) => `Owner of ${p.company}`,
      commit: (p, owner) => assign([p], owner),
      filter: 'multi',
      priority: 2,
    }),
    c.actions([
      {
        id: 'assign-me',
        label: 'Assign to me',
        icon: UserCheck,
        enabled: (p) => p.owner !== ME,
        run: (p) => assign([p], ME),
      },
      {
        id: 'qualify',
        label: 'Mark qualified',
        icon: BadgeCheck,
        enabled: (p) => p.status !== 'qualified',
        run: (p) => setStatus([p], 'qualified'),
      },
      {
        id: 'disqualify',
        label: 'Disqualify',
        icon: Ban,
        destructive: true,
        enabled: (p) => p.status !== 'disqualified',
        run: (p) => setStatus([p], 'disqualified'),
      },
    ]),
  ]
}

const COLUMNS = columnsFor({ assign: () => undefined, setStatus: () => undefined })

const store = defineControls({
  id: 'reach-prospects',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(
        c.codec(COLUMNS, { defaults: { sort: [{ id: 'company', desc: false }], pageSize: 10 } }),
      ),
    ),
  },
  widgets: {
    tiles: {
      intent: field
        .enum(['any', ...INTENTS], 'any')
        .labels({ any: 'Any intent', ...INTENT_LABELS }),
    },
    toolbar: {
      q: field.string(''),
      mine: field.boolean(false),
    },
  },
})

/** The facts a row leaves out at 390, and the city no column shows. */
function ProspectDetail({ prospect }: { prospect: Prospect }): ReactElement {
  const f = useFormat()
  return (
    <Facts
      rows={[
        { label: 'Industry', value: INDUSTRY_LABELS[prospect.industry] },
        { label: 'Headquarters', value: prospect.city },
        { label: 'Employees', value: f.number(prospect.size) },
        { label: 'Growth, 6 months', value: percent(prospect.growth) },
        { label: 'Intent', value: `${prospect.score} of 100, ${INTENT_WORD[prospect.intent]}` },
        { label: 'Contacts', value: f.number(prospect.contacts) },
        { label: 'Status', value: STATUS_LABELS[prospect.status] },
        { label: 'Owner', value: prospect.owner },
      ]}
    />
  )
}

function ProspectsRoute(): ReactElement {
  const query = shotState(useQuery(prospectsQuery))
  const queryClient = useQueryClient()
  const [q] = useControl(store.widget.toolbar.q)
  const [mine] = useControl(store.widget.toolbar.mine)
  const [intent] = useControl(store.widget.tiles.intent)

  const refresh = () => queryClient.invalidateQueries({ queryKey: prospectsKey })
  const assignment = useMutation({
    mutationFn: prospectsApi.assign,
    onSuccess: async (_done, { ids, owner }) => {
      await refresh()
      notify('success', {
        message: `${ids.length === 1 ? 'Company' : `${ids.length} companies`} assigned to ${owner === 'Unassigned' ? 'nobody' : owner}`,
      })
    },
  })
  const statusChange = useMutation({ mutationFn: prospectsApi.setStatus, onSuccess: refresh })
  const writes: Writes = {
    assign: (rows, owner) => assignment.mutate({ ids: rows.map((p) => p.id), owner }),
    setStatus: (rows, status) => statusChange.mutate({ ids: rows.map((p) => p.id), status }),
  }

  const needle = q.trim().toLowerCase()
  /** Every filter but the intent tiles: what the tiles count, so a pressed tile never counts its siblings away. */
  const kept = (query.data ?? []).filter(
    (p) =>
      (!mine || p.owner === ME) &&
      [p.company, INDUSTRY_LABELS[p.industry], p.city].some((text) =>
        text.toLowerCase().includes(needle),
      ),
  )
  const rows = kept.filter((p) => intent === 'any' || p.intent === intent)
  const unassigned = (level: Intent): string =>
    `${kept.filter((p) => p.intent === level && p.owner === 'Unassigned').length} unowned`

  const table = useDataTable({
    id: 'reach-prospects',
    label: 'Prospects',
    columns: columnsFor(writes),
    data: query.data === undefined ? undefined : rows,
    phase: query,
    getRowId: (p) => p.id,
    mode: { kind: 'client' },
    state: store.field.table,
    pager: 'pages',
    pageSizes: [10, 20, 50],
    bodyRows: 10,
    selection: {
      bulk: [
        {
          id: 'assign-me',
          label: 'Assign to me',
          icon: UserCheck,
          run: ({ rows: picked }) => writes.assign(picked, ME),
        },
        {
          id: 'qualify',
          label: 'Mark qualified',
          icon: BadgeCheck,
          run: ({ rows: picked }) => writes.setStatus(picked, 'qualified'),
        },
      ],
    },
    detailTitle: (p) => p.company,
    detail: (p) => <ProspectDetail prospect={p} />,
  })

  const filtered = needle !== '' || mine || intent !== 'any'
  const reset = (): void => {
    store.widget.toolbar.q.clear()
    store.widget.toolbar.mine.clear()
    store.widget.tiles.intent.clear()
  }

  return (
    <Page area="reach-prospects">
      <div data-shot="prospects">
        <DataPanel
          title="Prospects"
          subtitle="Companies that fit your customer profile"
          phase={query}
          actions={[
            { id: 'hand-over', label: 'Hand over', icon: ArrowLeftRight, run: () => undefined },
            {
              id: 'add-company',
              label: 'Add company',
              icon: Plus,
              primary: true,
              run: () => undefined,
            },
          ]}
          tiles={frameTiles(
            spec(store.widget.tiles.intent, 'Intent', {
              options: INTENTS.map((level) => ({ value: level, label: INTENT_WORD[level] })),
              facets: facetCounts(kept, (p) => p.intent),
            }),
            {
              tones: INTENT_TONE,
              notes: {
                high: unassigned('high'),
                medium: unassigned('medium'),
                low: unassigned('low'),
              },
            },
          )}
          toolbar={filterSlot([
            spec(store.widget.toolbar.q, 'Search', {
              as: 'search',
              placeholder: 'Search companies',
            }),
            spec(store.widget.toolbar.mine, 'My accounts'),
          ])}
          empty={
            rows.length > 0
              ? null
              : filtered
                ? { cause: 'No company matches these filters.', filtered: { reset } }
                : { cause: 'No companies fit the profile yet. Add a company to start prospecting.' }
          }
          bodySize={{ rows: 11 }}
          body={() => <DataTable table={table} />}
        />
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/prospects')({
  staticData: { title: 'Prospects' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ProspectsRoute,
})
