/**
 * Expression cycle 14 contract (1), one height for the cards of a row (n64 .16, n65 .25): a ChartCard beside
 * a taller DataPanel (`c14-row-panel`), a StatCard beside a ChartCard (`c14-row-stat`), a ChartCard beside a
 * shorter DataPanel (`c14-row-short`), and a lone ChartCard outside any row (`c14-lone`). Entry of
 * `kit-c14-row.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { DataPanel } from '../../../src/cards/data-panel'
import { RowList } from '../../../src/cards/row-list'
import { StatCard } from '../../../src/cards/stat-card'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Lines } from '../../../src/charts/parts/lines'
import { CardGrid } from '../../../src/page/card-grid'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'
import { Card } from '../../../src/ui/card'

type Day = { day: Date; load: number; score: number; rest: number }
const DAY_MS = 86_400_000
const START = Date.UTC(2026, 9, 1)
const DAYS: readonly Day[] = Array.from({ length: 30 }, (_, i) => ({
  day: new Date(START + i * DAY_MS),
  load: 40 + ((i * 13) % 50),
  score: 30 + ((i * 17) % 60),
  rest: 5 + ((i * 7) % 20),
}))
const blue = { light: 'var(--basalt-chart-1)', dark: 'var(--basalt-chart-1)' }
const dayOf = (d: Day): Date => d.day

type Site = { id: string; name: string; value: number }
const rowsOf = (n: number): Site[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `Site ${i + 1}`, value: 10 + i }))
const c = col<Site>()
const COLUMNS = [c.entity('name', { header: 'Site' }), c.number('value', { header: 'Value' })]

function Chart({ testId }: { testId: string }): ReactElement {
  return (
    <div data-testid={testId} className="contents">
      <ChartCard
        title="Load"
        figure={{ value: 62, unit: '%' }}
        chart={(box) => (
          <Lines
            label="Load per day"
            data={DAYS}
            x={{ value: dayOf }}
            height={box.height}
            series={[
              { mark: 'line', key: 'load', label: 'Load', color: blue, y: (d: Day) => d.load },
            ]}
          />
        )}
      />
    </div>
  )
}

function Panel({ id, count }: { id: string; count: number }): ReactElement {
  const table = useDataTable<Site>({
    id,
    label: 'Sites',
    columns: COLUMNS,
    data: rowsOf(count),
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return (
    <div data-testid={id} className="contents">
      <DataPanel
        title="Sites"
        phase="ready"
        bodySize={{ rows: count + 1 }}
        body={() => <DataTable table={table} height="fill" />}
      />
    </div>
  )
}

/** Plain cards of unequal content, each inside a wrapper of its own, as a page's components return them. */
function Wrapped({ count, lines }: { count: number; lines: readonly number[] }): ReactElement {
  return (
    <CardGrid>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} data-testid="fill-cell">
          <Card>
            {Array.from({ length: lines[i % lines.length] ?? 1 }, (_, line) => (
              <p key={line}>Line {line + 1}</p>
            ))}
          </Card>
        </div>
      ))}
    </CardGrid>
  )
}

/** A tall card beside a wrapped `RowList`, a card with a height of its own and two cards stacked in one cell. */
function Beside(): ReactElement {
  return (
    <CardGrid>
      <Card data-testid="fill-tall">
        <div className="h-96">Tall</div>
      </Card>
      <div data-testid="fill-list">
        <RowList title="Waits" items={[{ label: 'One' }]} bodyRows={3} />
      </div>
      <div data-testid="fill-own">
        <Card className="h-20">Own height</Card>
      </div>
      <div data-testid="fill-stack" className="flex flex-col gap-3">
        <Card>Upper</Card>
        <Card>Lower</Card>
      </div>
    </CardGrid>
  )
}

/** The host widths are the containers the grids key on, inside one wide viewport. */
function Fill(): ReactElement {
  return (
    <>
      <section data-testid="fill-row" className="w-[900px]">
        <Wrapped count={3} lines={[1, 6, 3]} />
      </section>
      <section data-testid="fill-two" className="w-[600px]">
        <Wrapped count={3} lines={[1]} />
      </section>
      <section data-testid="fill-edge" className="w-[743.75px]">
        <Wrapped count={3} lines={[1]} />
      </section>
      {[3, 4, 5, 6, 7, 8].map((count) => (
        <section key={count} data-testid={`fill-sweep-${count}`} className="w-[600px]">
          <Wrapped count={count} lines={[1]} />
        </section>
      ))}
      <section data-testid="fill-three" className="w-[800px]">
        <Wrapped count={4} lines={[1]} />
      </section>
      <div data-testid="fill-short" className="h-10">
        <Card>
          <div className="h-20">Taller than its sized parent</div>
        </Card>
      </div>
      <div data-testid="fill-centred" className="flex">
        <div className="flex min-h-96 w-full items-center justify-center">
          <Card fill={false} className="w-full max-w-sm">
            <p>Join</p>
          </Card>
        </div>
      </div>
      <section data-testid="fill-beside" className="w-[1100px]">
        <Beside />
      </section>
    </>
  )
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <section data-testid="c14-row-panel">
        <CardGrid min="regular">
          <Chart testId="c14-row-panel-chart" />
          <Panel id="c14-row-panel-table" count={16} />
        </CardGrid>
      </section>
      <section data-testid="c14-row-stat">
        <CardGrid min="regular">
          <div data-testid="c14-row-stat-card" className="contents">
            <StatCard
              title="Ready"
              value={78}
              delta={{ value: '+11', polarity: 'up-good' }}
              phase="ready"
            />
          </div>
          <Chart testId="c14-row-stat-chart" />
        </CardGrid>
      </section>
      <section data-testid="c14-row-short">
        <CardGrid min="regular">
          <Chart testId="c14-row-short-chart" />
          <Panel id="c14-row-short-table" count={3} />
        </CardGrid>
      </section>
      <section data-testid="c14-lone" className="max-w-[880px]">
        <Chart testId="c14-lone-chart" />
      </section>
      <Fill />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
