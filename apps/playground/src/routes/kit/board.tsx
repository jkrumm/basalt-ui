import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { useFormat } from 'basalt-ui'
import { applyMove, Board, KanbanCard } from 'basalt-ui/cards'
import type { BoardProps, CardChip } from 'basalt-ui/cards'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { drag, SortableList } from 'basalt-ui/ui/sortable-list'
import { VirtualList } from 'basalt-ui/ui/virtual-list'
import { Building2 } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

type Translate = ReturnType<typeof useLingui>['t']
type Stage = 'lead' | 'qualified' | 'proposal' | 'won' | 'lost'
type Deal = {
  id: string
  title: string
  age: string
  meta: readonly [string]
  value: number
  enterprise: boolean
}

/** A deal above 30k is an enterprise deal: the card says so with a chip. */
const enterpriseChip = (t: Translate): CardChip => ({ label: t(msg`Enterprise`), icon: Building2 })

const NAMES = [
  'Northwind',
  'Contoso',
  'Fabrikam',
  'Tailspin',
  'Wingtip',
  'Litware',
  'Adatum',
  'Proseware',
]
const deal = (stage: Stage, i: number): Deal => {
  const value = 4_800 + ((i * 7919) % 41_000)
  return {
    id: `${stage}-${i + 1}`,
    title: `${NAMES[(i * 3 + stage.length) % NAMES.length]} ${['renewal', 'expansion', 'pilot', 'new seats'][i % 4]}`,
    age: `${(i % 9) + 1} d`,
    meta: [`DL-${1000 + stage.length * 97 + i}`],
    value,
    enterprise: value > 30_000,
  }
}
const seed = (stage: Stage, n: number): Deal[] =>
  Array.from({ length: n }, (_, i) => deal(stage, i))

const columnsOf = (
  deals: Record<Stage, Deal[]>,
  usd: (n: number) => string,
  t: Translate,
): BoardProps<Stage, Deal>['columns'] => {
  const total = (s: Stage): string => usd(deals[s].reduce((sum, d) => sum + d.value, 0))
  return [
    { id: 'lead', label: t(msg`Lead`), tone: 'neutral', total: total('lead') },
    { id: 'qualified', label: t(msg`Qualified`), tone: 'info', total: total('qualified') },
    { id: 'proposal', label: t(msg`Proposal`), tone: 'warn', total: total('proposal') },
    { id: 'won', label: t(msg`Won`), tone: 'good', total: total('won') },
    { id: 'lost', label: t(msg`Lost`), tone: 'bad', total: total('lost') },
  ]
}

const LINKS = [
  { id: 'home', label: msg`Home` },
  { id: 'issues', label: msg`Issues` },
  { id: 'runs', label: msg`Runs` },
  { id: 'deploys', label: msg`Deploys` },
  { id: 'settings', label: msg`Settings` },
]

/** `Board` on the shipped engine over a pipeline (one long column, one empty), and a `SortableList`. */
function BoardRoute(): ReactElement {
  const { t } = useLingui()
  const [deals, setDeals] = useState<Record<Stage, Deal[]>>(() => ({
    lead: seed('lead', 120),
    qualified: seed('qualified', 6),
    proposal: seed('proposal', 4),
    won: seed('won', 3),
    lost: [],
  }))
  const [links, setLinks] = useState(LINKS)
  const [stage, setStage] = useState<Stage>('qualified')
  const f = useFormat()
  const usd = (n: number): string => f.money(n, 'USD', { maximumFractionDigits: 0 })
  return (
    <Page area="kit-board">
      <PageBar title={t`Pipeline`} />
      <Section title={t`Deals by stage`} summary={t`Drag a card to change its stage`}>
        <Board
          label={t`Deals by stage`}
          columns={columnsOf(deals, usd, t)}
          items={deals}
          active={stage}
          onActiveChange={setStage}
          drag={drag}
          virtual={{ list: VirtualList, cardHeight: 134 }} // two meta lines, a chip row and a 44 px menu on a coarse pointer
          onMove={(m) => setDeals((prev) => applyMove(prev, m))}
          card={(d, move) => (
            <KanbanCard
              id={d.id}
              title={d.title}
              age={d.age}
              meta={[d.meta[0], usd(d.value)]}
              chips={d.enterprise ? [enterpriseChip(t)] : []}
              move={move}
            />
          )}
        />
      </Section>
      <Section title={t`Sidebar order`} summary={t`Drag a handle, or use the arrow keys`}>
        <SortableList
          label={t`Sidebar order`}
          items={links}
          itemLabel={(l) => t(l.label)}
          onMove={({ from, to }) =>
            setLinks((prev) => prev.toSpliced(from, 1).toSpliced(to, 0, prev[from]!))
          }
          className="max-w-96"
        >
          {(l) => <span className="text-sm text-foreground">{t(l.label)}</span>}
        </SortableList>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/board')({
  staticData: { title: label(msg`Board`) },
  component: BoardRoute,
})
