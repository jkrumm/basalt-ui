/**
 * The `charts-gauge` fixture (plan row loop-lib-gauge): one score per card, drawn by `Gauge` inside
 * the v3 `ChartCard`: one with named bands and a detail line, one at the start of its scale with a
 * long figure, one in a short card. Entry of `charts-gauge.browser.test.ts`.
 *
 * Probes: `gg-bands`, `gg-long` and `gg-short` (the cards).
 */
import { createRoot } from 'react-dom/client'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Gauge } from '../../../src/charts/parts/gauge'
import type { GaugeProps, GaugeThreshold } from '../../../src/charts/parts/gauge'

const LOAD: readonly GaugeThreshold[] = [
  { from: 0, tone: 'good', label: 'Healthy' },
  { from: 70, tone: 'warn', label: 'Watch' },
  { from: 90, tone: 'bad', label: 'Critical' },
]
const dollars = (v: number): string => `US$${v.toLocaleString('en-US')}`

function Card({
  testid,
  height,
  ...gauge
}: { testid: string; height?: 'short' } & Omit<GaugeProps, 'height'>) {
  return (
    <div data-testid={testid}>
      <ChartCard
        title={gauge.label}
        {...(height !== undefined && { height })}
        chart={(box) => <Gauge {...gauge} height={box.height} />}
      />
    </div>
  )
}

function Fixture() {
  return (
    <main className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
      <Card
        testid="gg-bands"
        label="Training load"
        value={72}
        thresholds={LOAD}
        detail="of the weekly budget"
      />
      <Card testid="gg-long" label="Spend" value={0} max={2_000_000} format={dollars} />
      <Card testid="gg-short" label="Disk" value={91} thresholds={LOAD} height="short" />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
