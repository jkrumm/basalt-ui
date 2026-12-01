/**
 * The `frame-regions` fixture: a `DataPanel` with every region (counted tabs, a stat strip, a body beside
 * a chart pane, a status-line footer) and a `ChartCard` with tabs, a figure, a strip and a footer, each
 * in its ready, loading, empty and error phase, side by side at one width. Entry of
 * `frame-regions.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { DataPanel } from '../../../src/cards/data-panel'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import type { FilterSpec } from '../../../src/controls/contract'
import { frameTabs } from '../../../src/core/frame-regions'
import type { FrameStrip } from '../../../src/core/phase'
import type { Phase } from '../../../src/core/ports'

const PHASES = ['ready', 'loading', 'empty', 'error'] as const
type Shown = (typeof PHASES)[number]

const STATUS: FilterSpec<string> = {
  handle: {
    key: 'status',
    kind: 'enum',
    useValue: () => ['all', () => undefined],
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear: () => undefined,
    isDefault: true,
    options: [
      { value: 'all', label: 'All' },
      { value: 'exhausted', label: 'Exhausted' },
      { value: 'healthy', label: 'Healthy' },
    ],
  },
  label: 'Status',
  scope: 'page',
  facets: [
    { value: 'all', count: 18 },
    { value: 'exhausted', count: 5 },
    { value: 'healthy', count: 10 },
  ],
}
const TABS = frameTabs(STATUS)

const STRIP: FrameStrip = [
  { label: 'Spend', value: '$643.6K', sub: '76% of budget' },
  { label: 'Conversions', value: '27.8K', delta: { value: '-6%', polarity: 'up-good' } },
  { label: 'ROAS', value: '5.0', unit: 'x', sub: 'Target 4.3x' },
  { label: 'Below target', value: 21, sub: 'of 30' },
]

const LEGEND = [
  { key: 'ok', label: 'Healthy', color: { light: 'green', dark: 'green' }, value: 10 },
  { key: 'bad', label: 'Exhausted', color: { light: 'red', dark: 'red' }, value: 5 },
]

const phaseOf = (shown: Shown): { phase: Phase; empty: { cause: string } | null } =>
  shown === 'error'
    ? { phase: { tag: 'error', retry: () => undefined }, empty: null }
    : shown === 'empty'
      ? { phase: 'ready', empty: { cause: 'Nothing yet.' } }
      : { phase: shown, empty: null }

function Panel({ shown }: { shown: Shown }): ReactElement {
  const { phase, empty } = phaseOf(shown)
  return (
    <div data-testid={`panel-${shown}`} className="min-w-0">
      <DataPanel
        title="Reliability index"
        subtitle={['18 SLOs', '5 exhausted']}
        actions={[{ id: 'new', label: 'New SLO', run: () => undefined }]}
        tabs={TABS}
        strip={STRIP}
        phase={phase}
        empty={empty}
        bodySize={{ height: 220 }}
        body={() => <div className="h-55" />}
        pane={{
          title: 'Budget index',
          subtitle: 'Budget left per SLO',
          action: { id: 'details', label: 'Details', run: () => undefined },
          legend: LEGEND,
          chart: () => <div className="h-full" />,
        }}
        footer={{
          line: ['Showing 18 of 18 SLOs', '2 muted'],
          end: { label: 'Evaluated', value: '14:20' },
        }}
      />
    </div>
  )
}

function Chart({ shown }: { shown: Shown }): ReactElement {
  const { phase, empty } = phaseOf(shown)
  return (
    <div data-testid={`chart-${shown}`} className="min-w-0">
      <ChartCard
        title="Floor price"
        badge={{ label: 'Alert 2.30', tone: 'warn', dot: true }}
        subtitle={['Lumen Keys', '8,888 items']}
        tabs={TABS}
        phase={phase}
        empty={empty}
        figure={{
          label: 'Lowest ask',
          value: '2.418',
          unit: 'ETH',
          period: 'past 90 days',
          facts: ['$7,854.63', 'Top bid 2.355'],
        }}
        legend={LEGEND}
        legendAt="foot"
        height="short"
        chart={() => <div className="h-full" />}
        strip={STRIP}
        footer={[{ label: 'Lowest ask', value: '6 marketplaces' }]}
      />
    </div>
  )
}

function Fixture(): ReactElement {
  return (
    <main data-testid="fr-root" className="flex flex-col gap-6 p-4">
      <div className="grid grid-cols-4 gap-4 max-[800px]:grid-cols-1">
        {PHASES.map((shown) => (
          <Panel key={shown} shown={shown} />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-4 max-[800px]:grid-cols-1">
        {PHASES.map((shown) => (
          <Chart key={shown} shown={shown} />
        ))}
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
