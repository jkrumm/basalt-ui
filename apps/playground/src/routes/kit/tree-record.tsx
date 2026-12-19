import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import type { MessageDescriptor } from '@lingui/core'
import { notify, useControl } from 'basalt-ui'
import { createFileRoute } from '@tanstack/react-router'
import { Facts, Page, PageBar, PropertyList, Section, SplitPage, ToastHost } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { DataPanel } from 'basalt-ui/cards'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { RecentList, RevisionList } from 'basalt-ui/ui/document-list'
import type { RecentItem, Revision } from 'basalt-ui/ui/document-list'
import { TREE_DEFAULTS, Tree, treePrefs } from 'basalt-ui/ui/tree'
import type { TreeMenuEntry } from 'basalt-ui/ui/tree'
import { Archive, Building2, Globe, MapPin } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

type Health = 'healthy' | 'renewal' | 'at-risk'
type Account = {
  id: string
  name: string
  kind: 'account'
  owner: string
  plan: string
  seats: number
  health: Health
}
type Group = { id: string; name: string; kind: 'region' | 'country'; children: readonly Node[] }
type Node = Account | Group

const OWNERS = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Edsger Dijkstra', 'Barbara Liskov']
const PLANS = ['Team', 'Business', 'Enterprise']
const HEALTH: readonly Health[] = ['healthy', 'healthy', 'renewal', 'healthy', 'at-risk']
const REGIONS: readonly [string, readonly [string, readonly string[]][]][] = [
  [
    'Europe',
    [
      ['Germany', ['Northwind', 'Contoso', 'Fabrikam']],
      ['France', ['Tailspin', 'Wingtip']],
      ['Spain', ['Litware']],
    ],
  ],
  [
    'Americas',
    [
      ['United States', ['Adatum', 'Proseware', 'Lucerne', 'Margie']],
      ['Brazil', ['Trey', 'Coho']],
    ],
  ],
  [
    'Asia Pacific',
    [
      ['Japan', ['Alpine', 'Fourth']],
      ['Australia', ['Humongous', 'Relecloud']],
    ],
  ],
]

let n = 0
const SEED: readonly Node[] = REGIONS.map(([region, countries]) => ({
  id: region.toLowerCase().replaceAll(' ', '-'),
  name: region,
  kind: 'region',
  children: countries.map(([country, names]) => ({
    id: country.toLowerCase().replaceAll(' ', '-'),
    name: country,
    kind: 'country',
    children: names.map((name) => {
      n += 1
      return {
        id: `acct-${n}`,
        name,
        kind: 'account',
        owner: OWNERS[n % OWNERS.length] ?? '',
        plan: PLANS[n % PLANS.length] ?? '',
        seats: 20 + ((n * 37) % 400),
        health: HEALTH[n % HEALTH.length] ?? 'healthy',
      } satisfies Account
    }),
  })),
}))

const store = defineControls({
  id: 'kit-tree-record',
  scope: 'page',
  fields: { account: field.string('', { history: 'push' }) },
})

const accountPrefs = treePrefs('kit-accounts')

const HEALTH_BADGE = {
  healthy: undefined,
  renewal: { label: msg`Renewal`, tone: 'warn' },
  'at-risk': { label: msg`At risk`, tone: 'bad' },
} as const

const accountsIn = (node: Node): number =>
  node.kind === 'account' ? 1 : node.children.reduce((sum, child) => sum + accountsIn(child), 0)

function find(nodes: readonly Node[], id: string): Node | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.kind !== 'account') {
      const below = find(node.children, id)
      if (below !== undefined) return below
    }
  }
  return undefined
}

/** Every group id: the record page opens the whole tree. */
const groupIds = (nodes: readonly Node[]): string[] =>
  nodes.flatMap((node) => (node.kind === 'account' ? [] : [node.id, ...groupIds(node.children)]))

type Attention = Account & { country: string }

/** The accounts due for renewal or at risk, with the country they sit in. */
const needingAttention = (nodes: readonly Node[], country = ''): Attention[] =>
  nodes.flatMap((node) => {
    if (node.kind !== 'account')
      return needingAttention(node.children, node.kind === 'country' ? node.name : country)
    return node.health === 'healthy' ? [] : [{ ...node, country }]
  })

const c = col<Attention>()

/** The answer at rest: who needs a call this week. */
function Attention({ accounts }: { accounts: readonly Node[] }): ReactElement {
  const { t } = useLingui()
  const table = useDataTable({
    id: 'kit-tree-record-attention',
    label: t`Accounts needing attention`,
    columns: [
      c.entity('name', { header: label(msg`Account`), sub: (row) => row.country }),
      c.text('plan', { header: label(msg`Plan`) }),
      c.text('owner', { header: label(msg`Owner`) }),
      c.number('seats', { header: label(msg`Seats`) }),
    ],
    data: needingAttention(accounts),
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
  })
  const rows = needingAttention(accounts)
  return (
    <DataPanel
      title={t`Needs attention`}
      subtitle={t`Accounts due for renewal or at risk, with who owns the call`}
      bodySize={{ rows: rows.length + 1 }}
      body={() => <DataTable table={table} />}
    />
  )
}

const HOUR = 3_600_000
const RECENT_LIMIT = 6

type Change = { author: string; summary: string; tag?: string; hoursAgo: number }

const author = (account: Account, step: number): string =>
  OWNERS[(account.seats + step) % OWNERS.length] ?? account.owner

/** A made-up change list of an account, newest first; the first entry is what the account holds now. */
const changesOf = (account: Account, t: (message: MessageDescriptor) => string): Change[] => [
  { author: account.owner, summary: t(msg`Seats set to ${account.seats}`), hoursAgo: 0 },
  { author: author(account, 1), summary: t(msg`Plan changed to ${account.plan}`), hoursAgo: 5 },
  {
    author: account.owner,
    summary: t(msg`Owner changed`),
    tag: t(msg`Auto-saved`),
    hoursAgo: 30,
  },
  { author: author(account, 2), summary: t(msg`Account created`), hoursAgo: 120 },
]

/** The open account's change list: selecting one shows its summary, Restore says it was restored. */
function AccountHistory({ account }: { account: Account }): ReactElement {
  const { t } = useLingui()
  const [now] = useState(() => Date.now())
  const [selected, setSelected] = useState<string | null>(null)
  const changes = changesOf(account, t)
  const revisions: Revision[] = changes.map((change, i) => ({
    id: `${account.id}-${i}`,
    at: now - change.hoursAgo * HOUR,
    author: change.author,
    summary: change.summary,
    ...(change.tag !== undefined && { tag: change.tag }),
    ...(i === 0 && { current: true }),
  }))
  const shown = revisions.find((revision) => revision.id === selected)
  return (
    <Section title={t`History`}>
      <div data-shot="account-history" className="flex min-w-0 flex-col gap-3">
        <RevisionList
          label={t`Saved revisions of ${account.name}`}
          revisions={revisions}
          selectedId={selected}
          onSelect={setSelected}
          onRestore={() =>
            notify('success', { message: t`Restored the revision of ${account.name}` })
          }
        />
        {shown !== undefined && <Facts rows={[{ label: t`Change`, value: shown.summary ?? '' }]} />}
      </div>
    </Section>
  )
}

const update = (nodes: readonly Node[], id: string, patch: Partial<Account>): Node[] =>
  nodes.map((node) => {
    if (node.kind === 'account') return node.id === id ? { ...node, ...patch } : node
    return { ...node, children: update(node.children, id, patch) }
  })

/**
 * A tree that drives the record beside it: accounts by region and country, the open account's
 * properties edited in place, and an app action (Archive) added to every account's menu after the
 * built-ins. Renaming the account in the record renames its row.
 */
function TreeRecordRoute(): ReactElement {
  const { t } = useLingui()
  const healthBadge = (health: Health) => {
    const badge = HEALTH_BADGE[health]
    return badge === undefined ? undefined : { label: t(badge.label), tone: badge.tone }
  }
  const [accounts, setAccounts] = useState(SEED)
  const [archived, setArchived] = useState<ReadonlySet<string>>(() => new Set())
  const [open, setOpen] = useControl(store.field.account)
  const [opened, setOpened] = useState<readonly { id: string; at: number }[]>([])
  const node = open === '' ? undefined : find(accounts, open)
  const account = node?.kind === 'account' ? node : undefined
  const show = (id: string): void => {
    setOpen(id)
    if (find(accounts, id)?.kind !== 'account') return
    setOpened((old) => [{ id, at: Date.now() }, ...old.filter((one) => one.id !== id)])
  }
  // The open account leads even when the URL opened it, so the list is never empty beside a record.
  const recent: RecentItem[] = [
    ...(account === undefined
      ? []
      : [{ id: account.id, at: opened.find((o) => o.id === account.id)?.at }]),
    ...opened.filter((one) => one.id !== account?.id),
  ]
    .slice(0, RECENT_LIMIT)
    .flatMap(({ id, at }) => {
      const one = find(accounts, id)
      if (one?.kind !== 'account') return []
      return [
        { id, label: one.name, sub: one.plan, icon: Building2, ...(at !== undefined && { at }) },
      ]
    })
  const actions = ({ item }: { item: Node }): readonly TreeMenuEntry<Node>[] =>
    item.kind !== 'account'
      ? TREE_DEFAULTS
      : [
          ...TREE_DEFAULTS,
          'separator',
          {
            id: 'archive',
            label: archived.has(item.id) ? t`Restore` : t`Archive`,
            icon: Archive,
            run: ({ items }) =>
              setArchived((old) => {
                const next = new Set(old)
                for (const one of items) if (!next.delete(one.id)) next.add(one.id)
                return next
              }),
          },
        ]
  return (
    <Page area="kit-tree-record" fill>
      <PageBar title={t`Accounts`} />
      <SplitPage
        scroll="panes"
        selected={account !== undefined}
        onBack={store.field.account.clear}
        backLabel={t`Accounts`}
        resize={{ id: 'kit-tree-record', initial: 320 }}
        list={() => (
          <div data-shot="accounts-tree" className="h-full min-h-0">
            <Tree
              label={t`Accounts by region`}
              items={accounts}
              itemLabel={(a) => a.name}
              itemChildren={(a) => (a.kind === 'account' ? undefined : a.children)}
              icon={(a) =>
                a.kind === 'region' ? Globe : a.kind === 'country' ? MapPin : Building2
              }
              badge={(a) =>
                a.kind === 'account'
                  ? archived.has(a.id)
                    ? { label: t`Archived`, tone: 'neutral' }
                    : healthBadge(a.health)
                  : { count: accountsIn(a) }
              }
              actions={actions}
              active={open === '' ? undefined : open}
              onActiveChange={show}
              defaultExpanded={groupIds(SEED)}
              prefs={accountPrefs}
              icons={{ building: Building2, globe: Globe, pin: MapPin, archive: Archive }}
              edit={{ rename: (a, name) => setAccounts((all) => update(all, a.id, { name })) }}
            />
          </div>
        )}
        detail={() =>
          account === undefined ? (
            <div data-shot="attention" data-shot-absent="rest">
              <Attention accounts={accounts} />
            </div>
          ) : (
            <>
              <Section title={account.name}>
                <PropertyList
                  rows={[
                    {
                      id: 'name',
                      kind: 'text',
                      label: t`Name`,
                      value: account.name,
                      autoComplete: 'organization',
                      onCommit: (name) => setAccounts((all) => update(all, account.id, { name })),
                    },
                    {
                      id: 'seats',
                      kind: 'number',
                      label: t`Seats`,
                      value: account.seats,
                      unit: 'seats',
                      min: 1,
                      max: 10000,
                      onCommit: (seats) => setAccounts((all) => update(all, account.id, { seats })),
                    },
                    { id: 'owner', label: t`Owner`, value: account.owner },
                  ]}
                />
                <Facts
                  rows={[
                    { label: t`Plan`, value: account.plan },
                    {
                      label: t`Health`,
                      value: archived.has(account.id)
                        ? t`Archived`
                        : (healthBadge(account.health)?.label ?? t`Healthy`),
                    },
                  ]}
                />
              </Section>
              <Section title={t`Recently opened`}>
                <RecentList label={t`Recently opened accounts`} items={recent} onOpen={show} />
              </Section>
              <AccountHistory key={account.id} account={account} />
            </>
          )
        }
      />
      <ToastHost />
    </Page>
  )
}

export const Route = createFileRoute('/kit/tree-record')({
  staticData: { title: label(msg`Tree and record`) },
  component: TreeRecordRoute,
})
