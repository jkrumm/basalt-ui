/**
 * The `charts-edge-tooltip` fixture: a `ChartCard` around a two-bucket `Bars`, pinned to the page's right edge,
 * so keyboard focus on the last bar opens its tooltip where the viewport ends. Entry of
 * `charts-edge-tooltip.browser.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import { Bars } from '../../../src/charts/parts/bars'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import type { BoxSlot } from '../../../src/core/ports'

type Row = { day: string; rounds: number }
const rows: Row[] = [
  { day: 'Dec 15', rounds: 120 },
  { day: 'Dec 22', rounds: 340 },
]
const color = { light: '#0b6bcb', dark: '#5aa9f0' }

const chart: BoxSlot = () => (
  <Bars
    label="Rounds per week"
    height={280}
    data={rows}
    x={{ value: (d: Row) => d.day }}
    series={[{ mark: 'bar', key: 'rounds', label: 'Rounds', color, y: (d: Row) => d.rounds }]}
  />
)

function Fixture() {
  return (
    <main className="flex min-h-screen w-full flex-col p-4 text-foreground">
      <div data-testid="edge" className="ml-auto w-full min-w-0">
        <ChartCard title="Rounds" phase="ready" chart={chart} />
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Fixture />)
