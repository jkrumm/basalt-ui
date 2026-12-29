/**
 * The `frame-kept` fixture: each frame twice, ready and with kept data after a failed refresh, under
 * `data-testid="<frame>-<state>"`.
 */
import { createRoot } from 'react-dom/client'
import { DataPanel } from '../../../src/cards/data-panel'
import { StatCard } from '../../../src/cards/stat-card'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import type { Phase } from '../../../src/core/ports'

const STALE: Phase = {
  tag: 'stale',
  dataAt: Date.now() - 7_200_000,
  message: 'no answer within 5 s from the job runner on the second host',
}

const rows = () => <p>last good rows</p>

function Frames({ state }: { state: 'ready' | 'stale' }) {
  const phase = state === 'ready' ? 'ready' : STALE
  return (
    <>
      <div data-testid={`panel-${state}`}>
        <DataPanel title="Jobs" phase={phase} bodySize={{ height: 96 }} body={rows} />
      </div>
      <div data-testid={`stat-${state}`} className="max-w-xs">
        <StatCard title="Queued" phase={phase} value={42} sub="Across all hosts" />
      </div>
      <div data-testid={`chart-${state}`}>
        <ChartCard title="Requests" phase={phase} chart={rows} />
      </div>
    </>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(
  <main className="grid grid-cols-1 gap-4 p-4 text-sm text-foreground md:grid-cols-2">
    <div className="flex flex-col gap-4">
      <Frames state="ready" />
    </div>
    <div className="flex flex-col gap-4">
      <Frames state="stale" />
    </div>
  </main>,
)
