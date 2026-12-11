/**
 * The `info-hint` fixture: one glossary hint at each horizontal edge of the page and a stand-alone
 * hint in running text, no shell and no provider. Probes carry a `data-testid` on their wrapper:
 * `hint-left`, `hint-right` (the panel must flip and stay in view) and `hint-text`. Below them the
 * three frames that draw the glyph: a linked `StatCard` (`hint-stat`), a `ChartCard` over a hoverable
 * plot (`hint-chart`) and a `DataTable` whose column has `info` (`hint-column`).
 */
import { createRoot } from 'react-dom/client'
import { CardFooter } from '../../../src/cards/frame-kit'
import { StatCard } from '../../../src/cards/stat-card'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Lines } from '../../../src/charts/parts/lines'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'
import { Card, CardLink, Inset } from '../../../src/ui/card'
import { defineGlossary, InfoHint } from '../../../src/ui/info-hint'

const { InfoHint: Glossed } = defineGlossary({
  errand:
    'A step only a person can do: a device, a portal or a physical action. It carries the command that checks whether it is still needed.',
})

type Day = { day: Date; count: number }
const DAYS: Day[] = Array.from({ length: 14 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 8, i + 1)),
  count: 40 + ((i * 7) % 23),
}))

type Plan = { id: string; name: string; owner: string; cycle: number }
const PLANS: Plan[] = [{ id: 'a', name: 'Argo', owner: 'Ops', cycle: 4 }]
const COLUMNS = col<Plan>()
const PLAN_COLUMNS = [
  COLUMNS.text('name', { header: 'Plan' }),
  // A two-line header makes the row taller than the short label beside the info mark.
  COLUMNS.text('owner', { header: { label: 'Owner', sub: 'account' } }),
  COLUMNS.number('cycle', { header: 'Cycle', info: 'Median filed to closed over 7 days.' }),
]

function Plans() {
  const table = useDataTable<Plan>({
    id: 'hint-plans',
    label: 'Plans',
    columns: PLAN_COLUMNS,
    data: PLANS,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={table} />
}

function Frames() {
  return (
    <>
      <div data-testid="hint-stat" className="max-w-xs">
        <StatCard title="Shipped" value={388} href="#shipped" info="Merged pull requests." />
      </div>
      <div data-testid="hint-foot" className="max-w-xs">
        <StatCard
          title="Merged"
          value={4}
          href="#merged"
          footer={[{ label: 'Merged', value: 4, info: 'Pull requests merged this week.' }]}
        />
      </div>
      <div data-testid="hint-link" className="max-w-xs">
        <Card>
          <CardLink href="#link" label="Open issues" />
          <Inset>Open issues</Inset>
          <CardFooter
            footer={[
              { label: 'Open', value: 3, info: 'Issues not yet closed.' },
              { label: 'Waiting', value: null, reason: 'Not reported by this host' },
            ]}
          />
        </Card>
      </div>
      <div data-testid="hint-chart">
        <ChartCard
          title="Requests"
          info="Requests served per day."
          chart={(box) => (
            <Lines
              {...box}
              label="Requests"
              data={DAYS}
              x={{ value: (d: Day) => d.day }}
              series={[
                {
                  mark: 'line',
                  key: 'count',
                  label: 'Requests',
                  color: { light: '#0b6bcb', dark: '#5aa9f0' },
                  y: (d: Day) => d.count,
                },
              ]}
            />
          )}
        />
      </div>
      <div data-testid="hint-column" className="w-full">
        <Plans />
      </div>
    </>
  )
}

function Fixture() {
  return (
    <main className="flex flex-col gap-6 p-4 text-sm text-foreground">
      <div data-testid="hint-left" className="flex items-center">
        Errand <Glossed term="Errand" />
      </div>
      <div data-testid="hint-right" className="flex items-center justify-end">
        Errand <Glossed term="errand" />
      </div>
      <p data-testid="hint-text">
        Net revenue{' '}
        <InfoHint label="Net revenue">Revenue after refunds, per calendar month.</InfoHint> by
        month.
      </p>
      <Frames />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(<Fixture />)
