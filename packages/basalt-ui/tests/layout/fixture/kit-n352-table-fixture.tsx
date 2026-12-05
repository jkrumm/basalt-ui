/**
 * A 352 px column (the card beside a poker table, Issue 5088): a table of a card, the names that
 * voted it and a meter, a nested table whose child row is a line of names, a row state that speaks
 * once, and the two lists that write a row of names. Entry of `kit-n352.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { BarList } from '../../../src/cards/bar-list'
import { RowList } from '../../../src/cards/row-list'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'

type Vote = { id: string; card: string; names?: string; share?: number; parent?: string }
const NAMES =
  'Anna Becker, Ben Okafor, Clara Moreau, Dmitri Volkov, Elif Yildiz, Farid Haddad, Greta Lund, Hugo Santos'
const VOTES: readonly Vote[] = [
  { id: 'v3', card: '3', names: 'Anna Becker, Ben Okafor', share: 0.25 },
  { id: 'v5', card: '5', names: NAMES, share: 0.67 },
  { id: 'v8', card: '8', names: 'Greta Lund', share: 0.08 },
]
const c = col<Vote>()
const names = (width?: number) =>
  c.cell('names', {
    header: 'Voters',
    value: (r) => r.names,
    text: (v) => v,
    render: (v) => <span className="whitespace-normal">{v}</span>,
    ...(width !== undefined && { width }),
  })
/** The failing shapes of the Issue: an entity at its floor, a 19ch cell and a meter at priority 2. */
const WIDE = [
  c.entity('card', { header: 'Card' }),
  names(19),
  c.meter('share', { header: 'Share', max: 1, priority: 2 }),
]
/** The same table with a width on the name and the meter. */
const NARROW = [
  c.entity('card', { header: 'Card', width: 8 }),
  names(),
  c.meter('share', { header: 'Share', max: 1, priority: 2, width: 8 }),
]
const NESTED: readonly Vote[] = [
  { id: 'p5', card: '5', share: 0.67 },
  { id: 'p5n', card: '', names: NAMES, parent: 'p5' },
  { id: 'p3', card: '3', share: 0.25 },
]

function Votes({
  id,
  columns,
  nested = false,
  state = false,
}: {
  id: string
  columns: typeof WIDE
  nested?: boolean
  state?: boolean
}): ReactElement {
  const table = useDataTable<Vote>({
    id,
    label: 'Votes',
    columns,
    data: nested ? NESTED : VOTES,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'scroll',
    ...(nested && { nested: { parentOf: (r: Vote) => r.parent, blank: true } }),
    ...(state && {
      rowState: (r: Vote) =>
        r.parent === undefined ? undefined : { state: 'muted' as const, text: r.names ?? '' },
    }),
  })
  return (
    <div data-testid={id} className="w-[352px]">
      <DataTable table={table} />
    </div>
  )
}

function Lists(): ReactElement {
  return (
    <div className="flex w-[352px] flex-col gap-8">
      <div data-testid="n352-rows">
        <RowList
          title="Votes"
          phase="ready"
          lines={2}
          items={[
            { label: '3', value: '25 %', detail: 'Anna Becker, Ben Okafor', detailLines: 'all' },
            { label: '5', value: '67 %', detail: NAMES, detailLines: 'all' },
            { label: '8', value: '8 %', detail: 'Greta Lund' },
          ]}
        />
      </div>
      <div data-testid="n352-rows-clamped">
        <RowList
          title="Votes"
          phase="ready"
          lines={2}
          items={[{ label: '5', value: '67 %', detail: NAMES, detailLines: 2 }]}
        />
      </div>
      <div data-testid="n352-bars">
        <BarList
          title="Votes"
          phase="ready"
          items={[
            { label: '3', value: 2, detail: 'Anna Becker, Ben Okafor', detailLines: 'all' },
            { label: '5', value: 8, detail: NAMES, detailLines: 'all' },
            { label: '8', value: 1, detail: 'Greta Lund' },
          ]}
        />
      </div>
    </div>
  )
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <Votes id="n352-wide" columns={WIDE} />
      <Votes id="n352-narrow" columns={NARROW} />
      <Votes id="n352-nested" columns={NARROW} nested />
      <Votes id="n352-state" columns={NARROW} nested state />
      <Lists />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
