/**
 * The `charts-scatter` fixture (plan row sites-lib-dots): invented routes of a service, calls a day
 * on a reversed log axis against their p95 latency, drawn by `Scatter` inside the v3 `ChartCard`,
 * with a zone caption, named points and a list linked through one `useChartFocus`. Entry of
 * `charts-scatter.browser.test.ts`.
 *
 * Lines and rings are the chart's `marks`, and a click picks the point nearest the pointer.
 *
 * Probes: `sc-card` (the card), `sc-picked` (the clicked name), `sc-row-<id>` (the list rows), `sc-readout` (the focused name).
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { dot, lineY } from '../../../src/charts/engine-marks'
import { useChartFocus } from '../../../src/charts/focus'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Scatter } from '../../../src/charts/parts/scatter'
import { BASALT } from '../../../src/tokens'

type Route = { id: string; calls: number; ms: number; team: 'shop' | 'ops' }

/** `search` and `login` share their calls; `cart` sits close to `search`. */
export const ROUTES: readonly Route[] = [
  { id: 'search', calls: 4000, ms: 820, team: 'shop' },
  { id: 'login', calls: 4000, ms: 140, team: 'ops' },
  { id: 'cart', calls: 3600, ms: 780, team: 'shop' },
  { id: 'export', calls: 40, ms: 1450, team: 'ops' },
  { id: 'health', calls: 90000, ms: 40, team: 'ops' },
  { id: 'checkout', calls: 700, ms: 520, team: 'shop' },
  { id: 'upload', calls: 120, ms: 990, team: 'shop' },
]

const SERIES = [
  { key: 'shop', label: 'Shop' },
  { key: 'ops', label: 'Ops' },
]

function Fixture() {
  const focus = useChartFocus(ROUTES, { announce: (d) => `${d.id}: ${d.ms} ms` })
  const [picked, setPicked] = useState<Route | null>(null)
  return (
    <main className="grid grid-cols-1 gap-4 p-4">
      <div data-testid="sc-card">
        <ChartCard
          title="Latency against traffic"
          figure={{ value: focus.readout('All routes', (d) => d.id) }}
          chart={(box) => (
            <Scatter
              height={box.height}
              label="p95 latency against calls a day"
              data={ROUTES}
              x={{
                value: (d) => d.calls,
                scale: 'log',
                domain: [200000, 20],
                title: 'Calls a day, busiest left',
              }}
              y={{ value: (d) => d.ms, title: 'p95 ms', domain: [0, 1600] }}
              name={(d) => d.id}
              labelled={(d) => d.ms > 500 || d.id === 'health'}
              series={SERIES}
              seriesOf={(d) => d.team}
              zones={[
                {
                  axis: 'x',
                  from: 200000,
                  to: 2000,
                  fill: BASALT.selected,
                  label: 'Busy',
                },
              ]}
              focus={focus}
              selection={{ selected: picked, onSelect: setPicked }}
              marks={(plot) => [
                lineY(plot.data, {
                  id: 'ladder',
                  x: (d) => d.calls,
                  y: (d) => d.ms,
                  stroke: 'currentColor',
                }),
                dot(
                  plot.data.filter((d) => d.ms > 500),
                  {
                    id: 'ring',
                    x: (d) => d.calls,
                    y: (d) => d.ms,
                    r: 9,
                    fill: 'none',
                    stroke: 'currentColor',
                  },
                ),
              ]}
            />
          )}
        />
      </div>
      <p data-testid="sc-picked">{picked?.id ?? 'none'}</p>
      <p data-testid="sc-readout">{focus.datum?.id ?? 'none'}</p>
      <ul>
        {ROUTES.map((d, i) => (
          <li key={d.id} data-testid={`sc-row-${d.id}`} {...focus.item(i)}>
            {d.id}
          </li>
        ))}
      </ul>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
