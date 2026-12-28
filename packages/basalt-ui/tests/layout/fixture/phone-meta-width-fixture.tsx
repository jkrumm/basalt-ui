/**
 * The prospects list of `kit/reach/prospects` in brief, at 390 px in a pseudo-locale (bracketed, accented,
 * about a third longer): an entity with an icon, a meta industry and a long meta status, a spark, a meter as the
 * value, detail columns, an owner select and the row actions. `data-testid="pmw"` is the table; `pmw-parts`
 * splits its meter into parts.
 * Entry of `phone-meta-width.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { Building2 } from 'lucide-react'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'

type Owner = 'me' | 'anna'
type Prospect = {
  id: string
  company: string
  industry: string
  size: number
  score: number
  contacts: number
  status: string
  owner: Owner
  headcount: number[]
}
const PROSPECTS: readonly Prospect[] = [
  {
    id: 'p1',
    company: '[!! Ĥāṁbūrġ Ŀōġĩŝṫĩċŝ Ĝŗōûṗ !!]',
    industry: '[!! Ĩńďüŝŧŗîåł Ŝēŕvîċēś & Ļōġîŝŧîċŝ !!]',
    size: 240,
    score: 72,
    contacts: 4,
    status: '[!! Ĉōńŧåċŧēď Ŵîŧĥ Ŝàļēŝ !!]',
    owner: 'me',
    headcount: [200, 210, 220, 230, 236, 240],
  },
  {
    id: 'p2',
    company: 'Acme',
    industry: 'Retail',
    size: 40,
    score: 41,
    contacts: 1,
    status: 'New',
    owner: 'anna',
    headcount: [30, 32, 35, 36, 38, 40],
  },
]
const c = col<Prospect>()

const OWNERS = ['me', 'anna'] as const
const LONG_STATUS = '[!! Ĉōńŧåċŧēď Ŵîŧĥ Ŝàļēŝ !!]'
const STATUSES = ['New', LONG_STATUS] as const

const PARTS = [
  { label: 'Fit', value: (p: Prospect) => p.score / 2, tone: 'good' as const },
  { label: 'Reach', value: (p: Prospect) => p.score / 4, tone: 'info' as const },
]

function Table({
  id,
  icon,
  readout,
  parts,
}: {
  id: string
  icon?: boolean
  parts?: boolean
  readout?: (score: number) => string
}): ReactElement {
  const INTENT = {
    header: 'Intent',
    max: 100,
    format: readout ?? ((score: number) => `[!! ${score} ĥĩ !!]`),
    sentence: (p: Prospect) => `Intent ${p.score} of 100`,
    card: 'value' as const,
    priority: 1 as const,
  }
  const table = useDataTable<Prospect>({
    id,
    label: 'Prospects',
    columns: [
      c.entity('company', {
        header: 'Company',
        icon: () => Building2,
        priority: 1,
      }),
      c.text('industry', { header: 'Industry', priority: 2 }),
      c.spark('headcount', {
        header: 'Growth',
        points: (p) => p.headcount,
        delta: () => ({ value: 0.12, polarity: 'up-good' }),
        sentence: (p) => `Headcount ${p.size}`,
        priority: 2,
      }),
      c.number('size', { header: 'Employees', card: 'detail', priority: 3 }),
      parts === true
        ? c.meter('score', { ...INTENT, parts: PARTS })
        : c.meter('score', { ...INTENT, tone: () => 'good' }),
      c.number('contacts', { header: 'Contacts', card: 'detail', priority: 3 }),
      c.status('status', {
        header: 'Status',
        options: STATUSES,
        labels: { New: 'New', [LONG_STATUS]: LONG_STATUS },
        tone: () => 'neutral',
        ...(icon === true ? { icon: () => Building2 } : {}),
        filter: 'multi',
        priority: 2,
      }),
      c.select('owner', {
        header: 'Owner',
        options: OWNERS,
        labels: { me: 'Me', anna: 'Anna' },
        label: (p) => `Owner of ${p.company}`,
        commit: () => undefined,
        filter: 'multi',
        priority: 2,
      }),
      c.actions([
        { id: 'assign-me', label: 'Assign to me', run: () => undefined },
        { id: 'qualify', label: 'Mark qualified', run: () => undefined },
      ]),
    ],
    data: PROSPECTS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return (
    <div data-testid={id} className="min-w-0">
      <DataTable table={table} />
    </div>
  )
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <Table id="pmw" />
      <Table id="pmw-icon" icon />
      <Table id="pmw-parts" parts />
      <Table id="pmw-long" readout={(score) => `[!! ${score} ōūţ ōƒ ōńē ĥūńďŕēď !!]`} />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(<Fixture />)
