/**
 * The `charts-waffle` fixture (plan row loop-lib-waffle): a total of visits by source on a hundred
 * cells, drawn by `Waffle` inside the v3 `ChartCard`, with three categories in one card and eight in
 * the other, so the accent, the series colors and both neutral cell shapes are on the page. Entry of
 * `charts-waffle.browser.test.ts`.
 *
 * Probes: `wf-three` and `wf-eight` (the cards).
 */
import { createRoot } from 'react-dom/client'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Waffle } from '../../../src/charts/parts/waffle'
import { EIGHT, THREE } from './charts-waffle-data'
import type { Source } from './charts-waffle-data'

const sourceId = (s: Source): string => s.id
const sourceName = (s: Source): string => s.name
const visits = (s: Source): number => s.visits

function Card({ testid, data }: { testid: string; data: readonly Source[] }) {
  return (
    <div data-testid={testid}>
      <ChartCard
        title="Visits by source"
        chart={(box) => (
          <Waffle
            height={box.height}
            label="Visits by source"
            data={data}
            id={sourceId}
            name={sourceName}
            value={visits}
          />
        )}
      />
    </div>
  )
}

function Fixture() {
  return (
    <main className="grid grid-cols-2 gap-4 p-4">
      <Card testid="wf-three" data={THREE} />
      <Card testid="wf-eight" data={EIGHT} />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
