/**
 * A two-series `Lines` twice: in a `ChartCard`, whose chart box clips what hangs below the legend, and bare with a block
 * after it, which paints over it.
 */
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Lines } from '../../../src/charts/parts/lines'
import type { BoxSlot } from '../../../src/core/ports'

type Row = { day: Date; cpu: number; memory: number }

const BLUE = { light: '#0b6bcb', dark: '#5aa9f0' }
const AMBER = { light: '#9a5b00', dark: '#e0a84a' }

const rows: Row[] = Array.from({ length: 14 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 0, i + 1)),
  cpu: 40 + (i % 5) * 4,
  memory: 42 + (i % 3) * 5,
}))

const chart: BoxSlot = (box) => (
  <Lines
    height={box.height}
    label="Host load"
    data={rows}
    x={{ value: (r: Row) => r.day }}
    series={[
      { mark: 'line', key: 'cpu', label: 'CPU busy', color: BLUE, y: (r: Row) => r.cpu },
      { mark: 'line', key: 'memory', label: 'Memory used', color: AMBER, y: (r: Row) => r.memory },
    ]}
  />
)

const App = (): ReactElement => (
  <div className="flex flex-col gap-4 p-4">
    <div data-testid="card">
      <ChartCard title="Host" phase="ready" chart={chart} />
    </div>
    <div data-testid="bare">
      {chart({ phase: 'ready', height: 240 })}
      <div className="relative h-24">What comes next</div>
    </div>
  </div>
)

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {
    createRoot(document.getElementById('root')!).render(<App />)
  }
