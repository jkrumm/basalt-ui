/**
 * The keyboard readout chips over a time chart's ticks: one `ChartCard` of hourly readings across a day
 * with clock ticks on x and percent ticks on y, and one of daily readings with day-and-month ticks. Entry of `charts-chip-ticks.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { ChartCard, Lines } from '../../../src/charts'

const DATA = Array.from({ length: 25 }, (_, i) => ({
  at: new Date(2026, 11, 3, 17 + i).getTime(),
  load: 35 + ((i * 7) % 30),
}))
const GOOD = { light: 'var(--basalt-good)', dark: 'var(--basalt-good)' }
const DAILY = Array.from({ length: 60 }, (_, i) => ({
  at: new Date(2026, 0, 2 + i).getTime(),
  load: 35 + ((i * 7) % 30),
}))
const day = (x: unknown): string =>
  (x as Date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }).replace(/\.$/, '')
const clock = (x: unknown): string => `${String((x as Date).getHours()).padStart(2, '0')}:00`

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-4 p-4 text-foreground">
      <div data-testid="chip-ticks">
        <ChartCard
          title="Load"
          phase="ready"
          chart={(box) => (
            <Lines
              height={box.height}
              label="Load for each hour"
              data={DATA}
              x={{ value: (d) => new Date(d.at), format: clock }}
              y={{ domain: [0, 100], format: (v) => `${v} %` }}
              series={[
                {
                  mark: 'line',
                  key: 'load',
                  label: 'Load',
                  legend: false,
                  color: GOOD,
                  y: (d) => d.load,
                },
              ]}
            />
          )}
        />
      </div>
      <div data-testid="chip-ticks-daily">
        <ChartCard
          title="Daily load"
          phase="ready"
          chart={(box) => (
            <Lines
              height={box.height}
              label="Load for each day"
              data={DAILY}
              x={{ value: (d) => new Date(d.at), format: day }}
              y={{ domain: [0, 100], format: (v) => `${v} %` }}
              series={[
                {
                  mark: 'line',
                  key: 'load',
                  label: 'Load',
                  legend: false,
                  color: GOOD,
                  y: (d) => d.load,
                },
              ]}
            />
          )}
        />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
