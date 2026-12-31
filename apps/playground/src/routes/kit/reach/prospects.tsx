/**
 * Who opens it: an account executive choosing whom to call this week from the companies that fit the profile.
 * The question: which companies show buying intent, and which of them nobody owns yet?
 * The figures that answer: the intent split (high, medium, low, each with its share and its unassigned count) and, per company, its intent score, headcount growth, status and owner.
 */
import { createFileRoute } from '@tanstack/react-router'
import { msg, plural } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import { useLingui } from '@lingui/react/macro'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notify, useControl, useFormat } from 'basalt-ui'
import type { IconComponent } from 'basalt-ui'
import { DataPanel, frameTiles } from 'basalt-ui/cards'
import { facetCounts, filters, filter } from 'basalt-ui/controls'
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
import { label } from '../../../demo/i18n'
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
import { unwired } from '../../../demo/unwired'

/** What `useLingui` gives: the message tag of the active language. */
type Translate = ReturnType<typeof useLingui>['t']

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
const INTENT_WORD: Readonly<Record<Intent, MessageDescriptor>> = {
  high: msg`High`,
  medium: msg`Medium`,
  low: msg`Low`,
}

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

/** Each option's text at the active language, keyed like the option list. */
const translated = <K extends string>(
  t: Translate,
  words: Readonly<Record<K, MessageDescriptor>>,
): Record<K, string> =>
  Object.fromEntries(
    Object.entries<MessageDescriptor>(words).map(([key, word]) => [key, t(word)]),
  ) as Record<K, string>

/** An owner's name is a record; only the unowned choice is a word. */
const ownerLabels = (t: Translate): Record<Owner, string> => ({
  'Ines Kovac': 'Ines Kovac',
  'Rafael Mendes': 'Rafael Mendes',
  'Clara Holm': 'Clara Holm',
  'Jonah Fisher': 'Jonah Fisher',
  Unassigned: t(msg`Unassigned`),
})

type Writes = {
  assign: (rows: readonly Prospect[], owner: Owner) => void
  setStatus: (rows: readonly Prospect[], status: Status) => void
}

const c = col<Prospect>()

/** The columns, a function of `t` and the writes the owner cell and the row actions make: called once for the codec, once per render for the table. */
function columnsFor(t: Translate, { assign, setStatus }: Writes) {
  return [
    c.entity('company', {
      header: t(msg`Company`),
      icon: (p) => INDUSTRY_ICON[p.industry],
      priority: 1,
    }),
    c.text('industry', {
      header: t(msg`Industry`),
      labels: translated(t, INDUSTRY_LABELS),
      filter: 'text',
      // The company's icon is its industry, so the phone card does not spell it out beside the status.
      card: 'detail',
      priority: 2,
    }),
    c.spark('growth', {
      header: t(msg`Growth`),
      info: t(msg`Month-end headcount over the last six months, and its change.`),
      points: (p) => p.headcount,
      delta: (p) => ({ value: percent(p.growth), polarity: 'up-good' }),
      sentence: (p) =>
        t(msg`Headcount by month, ${p.headcount[0] ?? p.size} six months ago, ${p.size} now`),
      priority: 2,
    }),
    c.number('size', { header: t(msg`Employees`), card: 'detail', priority: 3 }),
    c.meter('score', {
      header: t(msg`Intent`),
      info: t(
        msg`Buying intent from 0 to 100, scored from the signals: high from 65, medium from 40.`,
      ),
      max: 100,
      tone: (score) => INTENT_TONE[intentOf(score)],
      format: (score) => t(msg`${score} ${t(INTENT_WORD[intentOf(score)])}`),
      sentence: (p) => t(msg`Intent ${p.score} of 100, ${t(INTENT_WORD[p.intent])}`),
      card: 'value',
      priority: 1,
    }),
    c.number('contacts', { header: t(msg`Contacts`), card: 'detail', priority: 3 }),
    c.status('status', {
      header: t(msg`Status`),
      options: STATUSES,
      labels: translated(t, STATUS_LABELS),
      tone: (status) => STATUS_TONE[status],
      filter: 'multi',
      priority: 2,
    }),
    c.select('owner', {
      header: t(msg`Owner`),
      options: OWNERS,
      labels: ownerLabels(t),
      label: (p) => t(msg`Owner of ${p.company}`),
      commit: (p, owner) => assign([p], owner),
      filter: 'multi',
      priority: 2,
    }),
    c.actions([
      {
        id: 'assign-me',
        label: t(msg`Assign to me`),
        icon: UserCheck,
        enabled: (p) => p.owner !== ME,
        run: (p) => assign([p], ME),
      },
      {
        id: 'qualify',
        label: t(msg`Mark qualified`),
        icon: BadgeCheck,
        enabled: (p) => p.status !== 'qualified',
        run: (p) => setStatus([p], 'qualified'),
      },
      {
        id: 'disqualify',
        label: t(msg`Disqualify`),
        icon: Ban,
        destructive: true,
        enabled: (p) => p.status !== 'disqualified',
        run: (p) => setStatus([p], 'disqualified'),
      },
    ]),
  ]
}

const store = defineControls({
  id: 'reach-prospects',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(
        c.codec(
          columnsFor(() => '', { assign: () => undefined, setStatus: () => undefined }),
          {
            defaults: { sort: [{ id: 'company', desc: false }], pageSize: 10 },
          },
        ),
      ),
    ),
  },
  widgets: {
    tiles: {
      intent: field.enum(['any', ...INTENTS], 'any').labels({
        any: label(msg`Any intent`),
        high: label(INTENT_LABELS.high),
        medium: label(INTENT_LABELS.medium),
        low: label(INTENT_LABELS.low),
      }),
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
  const { t } = useLingui()
  return (
    <Facts
      rows={[
        { label: t`Industry`, value: t(INDUSTRY_LABELS[prospect.industry]) },
        { label: t`Headquarters`, value: prospect.city },
        { label: t`Employees`, value: f.number(prospect.size) },
        { label: t`Growth, 6 months`, value: percent(prospect.growth) },
        {
          label: t`Intent`,
          value: t`${prospect.score} of 100, ${t(INTENT_WORD[prospect.intent])}`,
        },
        { label: t`Contacts`, value: f.number(prospect.contacts) },
        { label: t`Status`, value: t(STATUS_LABELS[prospect.status]) },
        { label: t`Owner`, value: ownerLabels(t)[prospect.owner] },
      ]}
    />
  )
}

function ProspectsRoute(): ReactElement {
  const { t } = useLingui()
  const query = shotState(useQuery(prospectsQuery))
  const queryClient = useQueryClient()
  const [q] = useControl(store.widget.toolbar.q)
  const [mine] = useControl(store.widget.toolbar.mine)
  const [intent] = useControl(store.widget.tiles.intent)
  const reset = store.useReset({
    only: [store.widget.toolbar.q, store.widget.toolbar.mine, store.widget.tiles.intent],
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: prospectsKey })
  const assignment = useMutation({
    mutationFn: prospectsApi.assign,
    onSuccess: async (_done, { ids, owner }) => {
      await refresh()
      const who = owner === 'Unassigned' ? t`nobody` : owner
      notify('success', {
        message:
          ids.length === 1
            ? t`Company assigned to ${who}`
            : t`${plural(ids.length, { one: '# company', other: '# companies' })} assigned to ${who}`,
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
      [p.company, t(INDUSTRY_LABELS[p.industry]), p.city].some((text) =>
        text.toLowerCase().includes(needle),
      ),
  )
  const rows = kept.filter((p) => intent === 'any' || p.intent === intent)
  const unassigned = (level: Intent): string =>
    t`${kept.filter((p) => p.intent === level && p.owner === 'Unassigned').length} unowned`

  const table = useDataTable({
    id: 'reach-prospects',
    label: t`Prospects`,
    columns: columnsFor(t, writes),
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
          label: t`Assign to me`,
          icon: UserCheck,
          run: ({ rows: picked }) => writes.assign(picked, ME),
        },
        {
          id: 'qualify',
          label: t`Mark qualified`,
          icon: BadgeCheck,
          run: ({ rows: picked }) => writes.setStatus(picked, 'qualified'),
        },
      ],
    },
    detailTitle: (p) => p.company,
    detail: (p) => <ProspectDetail prospect={p} />,
  })

  const filtered = needle !== '' || mine || intent !== 'any'

  return (
    <Page area="reach-prospects">
      <div data-shot="prospects">
        <DataPanel
          title={t`Prospects`}
          subtitle={t`Companies that fit your customer profile`}
          phase={query}
          actions={[
            { id: 'hand-over', label: t`Hand over`, icon: ArrowLeftRight, run: unwired },
            {
              id: 'add-company',
              label: t`Add company`,
              icon: Plus,
              primary: true,
              run: unwired,
            },
          ]}
          tiles={frameTiles(
            filter(store.widget.tiles.intent, t`Intent`, {
              options: INTENTS.map((level) => ({ value: level, label: t(INTENT_WORD[level]) })),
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
          toolbar={filters([
            filter(store.widget.toolbar.q, t`Search`, {
              as: 'search',
              placeholder: t`Search companies`,
            }),
            filter(store.widget.toolbar.mine, t`My accounts`),
          ])}
          empty={
            rows.length > 0
              ? null
              : filtered
                ? { cause: t`No company matches these filters.`, filtered: { reset } }
                : {
                    cause: t`No companies fit the profile yet. Add a company to start prospecting.`,
                  }
          }
          bodySize={{ rows: 11 }}
          body={() => <DataTable table={table} />}
        />
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/prospects')({
  staticData: { title: label(msg`Prospects`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ProspectsRoute,
})
