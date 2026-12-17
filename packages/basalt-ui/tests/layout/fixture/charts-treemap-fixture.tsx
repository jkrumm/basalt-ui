/**
 * The `charts-treemap` fixture (Issue 7466): about forty work categories of very uneven size drawn by
 * `Treemap` inside the v3 `ChartCard`, once flat with a status fill per tile, once grouped by team
 * and once shaded by a second number. Entry of `charts-treemap.browser.test.ts`.
 *
 * Probes: `tm-status`, `tm-teams`, `tm-age` (the cards), `tm-next` (swaps the counts), `tm-wrap` (one
 * 150 px tile with a long code name), `tm-plain` and `tm-chips` (two cards of one grid row, the
 * second with a state legend, the first with none), `tm-plain-narrow` and `tm-chips-narrow` (the same pair in
 * 520 px, where four states no longer fit one row).
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../../../src/charts/focus'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Treemap } from '../../../src/charts/parts/treemap'
import type { TreemapState } from '../../../src/charts/parts/treemap'

type Status = 'healthy' | 'slow' | 'blocked' | 'parked'
type Category = { id: string; team: string; count: number; status: Status; age: number }

const NAMES = [
  'Checkout errors',
  'Login',
  'Invoices',
  'Search',
  'Onboarding',
  'Imports',
  'Exports',
  'Billing',
  'Notifications',
  'Permissions',
  'Reports',
  'Sync',
  'Webhooks',
  'Mobile',
  'Settings',
  'Email',
  'Audit log',
  'API keys',
  'Uploads',
  'Calendar',
  'Tags',
  'Filters',
  'Themes',
  'Shortcuts',
  'Printing',
  'Tooltips',
  'Avatars',
  'Locales',
  'Timezones',
  'Cookies',
  'Favicons',
  'Fonts',
  'Redirects',
  'Sitemaps',
  'Feeds',
  'Banners',
  'Badges',
  'Emoji',
  'Drafts',
  'Trash',
]
const COUNTS = [
  412, 268, 190, 141, 118, 96, 74, 61, 52, 44, 37, 31, 27, 23, 20, 17, 15, 13, 11, 10, 9, 8, 7, 7,
  6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1,
]
const TEAMS = ['Payments', 'Platform', 'Growth', 'Support']
const STATUSES: readonly Status[] = ['healthy', 'healthy', 'slow', 'healthy', 'blocked', 'parked']

const CATEGORIES: readonly Category[] = NAMES.map((id, i) => ({
  id,
  team: TEAMS[(i * 7) % TEAMS.length] as string,
  count: COUNTS[i] as number,
  status: STATUSES[(i * 5) % STATUSES.length] as Status,
  age: (i * 13) % 29,
}))
/** The next week: the tail grows, the head shrinks. */
const LATER: readonly Category[] = CATEGORIES.map((c, i) => ({
  ...c,
  count: Math.max(1, Math.round(i < 8 ? c.count * 0.6 : c.count * 1.8 + (i % 5) * 9)),
}))

const STATES: readonly TreemapState<Status>[] = [
  { key: 'healthy', label: 'On pace', tone: 'good' },
  { key: 'slow', label: 'Slowing', tone: 'warn' },
  { key: 'blocked', label: 'Blocked', tone: 'bad' },
  { key: 'parked', label: 'Parked', tone: 'neutral' },
]
const id = (c: Category): string => c.id
const team = (c: Category): string => c.team
const count = (c: Category): number => c.count
const status = (c: Category): Status => c.status
const items = (n: number): string => String(n)
const AGE = { value: (c: Category) => c.age, label: 'Days open', format: items }

/** The code that did not fit a tile on one line (Issue 7867). */
const LONG: readonly Category[] = [
  { id: 'SF_APPLICATION_ID_MISSING', team: '', count: 12, status: 'healthy', age: 0 },
]

function Fixture() {
  const [later, setLater] = useState(false)
  const data = later ? LATER : CATEGORIES
  const focus = useChartFocus(data, { announce: (c) => `${c.id}, ${c.count} items` })
  const rows = (c: Category) => [
    { label: 'Team', value: c.team },
    { label: 'Status', value: STATES.find((s) => s.key === c.status)?.label ?? c.status },
  ]
  return (
    <main className="flex flex-col gap-4 p-4">
      <button type="button" data-testid="tm-next" onClick={() => setLater((on) => !on)}>
        Swap week
      </button>
      <div data-testid="tm-status">
        <ChartCard
          title="Open items by category"
          chart={(box) => (
            <Treemap
              height={box.height}
              label="Open items by category"
              data={data}
              id={id}
              name={id}
              value={count}
              getState={status}
              states={STATES}
              format={items}
              tooltip={{ valueLabel: 'Open', rows }}
              focus={focus}
            />
          )}
        />
      </div>
      <div data-testid="tm-teams">
        <ChartCard
          title="Open items by team"
          chart={(box) => (
            <Treemap
              height={box.height}
              label="Open items by team"
              data={data}
              id={id}
              parent={team}
              name={id}
              value={count}
              format={items}
            />
          )}
        />
      </div>
      <div data-testid="tm-wrap" className="w-[150px]">
        <Treemap
          height={160}
          label="Codes"
          data={LONG}
          id={id}
          name={id}
          value={count}
          format={items}
        />
      </div>
      <div className="grid grid-cols-2 items-stretch gap-4">
        <div data-testid="tm-plain" className="grid">
          <ChartCard
            title="Open items"
            chart={(box) => (
              <Treemap
                height={box.height}
                label="Open items"
                data={data}
                id={id}
                name={id}
                value={count}
                format={items}
              />
            )}
          />
        </div>
        <div data-testid="tm-chips" className="grid">
          <ChartCard
            title="Open items by status"
            chart={(box) => (
              <Treemap
                height={box.height}
                label="Open items by status"
                data={data}
                id={id}
                name={id}
                value={count}
                getState={status}
                states={STATES}
                format={items}
              />
            )}
          />
        </div>
      </div>
      <div className="grid w-full max-w-[520px] grid-cols-2 items-stretch gap-4">
        <div data-testid="tm-plain-narrow" className="grid">
          <ChartCard
            title="Open items"
            chart={(box) => (
              <Treemap
                height={box.height}
                label="Open items"
                data={data}
                id={id}
                name={id}
                value={count}
                format={items}
              />
            )}
          />
        </div>
        <div data-testid="tm-chips-narrow" className="grid">
          <ChartCard
            title="Open items by status"
            chart={(box) => (
              <Treemap
                height={box.height}
                label="Open items by status"
                data={data}
                id={id}
                name={id}
                value={count}
                getState={status}
                states={STATES}
                format={items}
              />
            )}
          />
        </div>
      </div>
      <div data-testid="tm-age">
        <ChartCard
          title="Age of the open items"
          chart={(box) => (
            <Treemap
              height={box.height}
              label="Age of the open items"
              data={data}
              id={id}
              name={id}
              value={count}
              shade={AGE}
              format={items}
            />
          )}
        />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
