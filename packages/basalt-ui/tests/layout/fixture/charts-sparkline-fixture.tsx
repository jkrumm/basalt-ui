/**
 * The `charts-sparkline` fixture (docs/v3/concepts/charts-cards-kanban.md section 9, charts-3): the
 * hand-SVG `Sparkline` and `MiniBars` in a real `StatCard` chart box (plot 56, label row 16) and bare.
 * No shell. The entry the `charts-sparkline` layout test bundles; the harness is told to "mount" it
 * by a no-op `window.basaltMountFixture`.
 *
 * Probes, each in a `data-testid` box:
 * - `cs-line`, `cs-area`, `cs-bars`: a `StatCard` whose chart slot draws the kind at `box.height`
 *   with `axisLabels`;
 * - `cs-weeks`: a `StatCard` sparkline of twelve named weeks with a 38 h outlier held by `cap`;
 * - `cs-image`: a bare `Sparkline` with no `axisLabels` (an image, no tab stop);
 * - `cs-wide`: five `MiniBars` in a wide box (the 24 px bar cap and the 3 px gap);
 * - `cs-dense`: 168 hourly `MiniBars` with a focus in a 320 px box (the phone's padding narrows it
 *   to the container), zeros among them;
 * - `cs-cell`: `MiniBars` with `axisLabels` in a `StatCell` of a two-column strip.
 */
import { createRoot } from 'react-dom/client'
import { StatCard } from '../../../src/cards/stat-card'
import { StatCell } from '../../../src/cards/stat-cell'
import { StatGroup } from '../../../src/cards/stat-group'
import { useChartFocus } from '../../../src/charts/focus'
import { MiniBars } from '../../../src/core/spark/mini-bars'
import { Sparkline } from '../../../src/core/spark/sparkline'

const DAYS = [12, 18, 9, 24, 31, 22, 40, 36, 28, 33, 45, 38, 52, 47]
const LABELS = ['Mon', 'Today', 'Sun'] as const
/** Twelve weeks with one 38 h outlier the `cap` holds (n27, expression-8.3). */
const WEEKS = [6.2, 7.1, 5.8, 38, 6.9, 7.4, 6.1, 8.1, 7.7, 6.6, 7.9, 7.4]
/** 168 hourly values, a zero every few hours: the dense strip that must stay in a 320 px box. */
const HOURLY = Array.from({ length: 168 }, (_, i) => (i * 37) % 23)
const GLYPH = (props: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={props.className} fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

/** The focus path does not pool, so 168 items reach the row as given. */
function Dense() {
  const focus = useChartFocus(
    HOURLY.map((value, n) => ({ value, n })),
    {
      announce: (d) => `${d.value} builds`,
    },
  )
  return <MiniBars points={HOURLY} focus={focus} height={48} sentence="Hourly builds" />
}

function Fixture() {
  return (
    <main className="flex max-w-xl flex-col gap-6 p-4 text-foreground">
      <h1 className="text-lg font-medium">Sparkline</h1>
      <div data-testid="cs-line">
        <StatCard
          icon={GLYPH}
          title="Shipped"
          value={388}
          phase="ready"
          chart={(box) => (
            <Sparkline
              points={DAYS}
              height={box.height}
              axisLabels={LABELS}
              sentence="Shipped per day"
            />
          )}
        />
      </div>
      <div data-testid="cs-area">
        <StatCard
          icon={GLYPH}
          title="Merged"
          value={212}
          phase="ready"
          chart={(box) => (
            <Sparkline
              points={DAYS}
              form="area"
              reference="mean"
              height={box.height}
              axisLabels={LABELS}
              sentence="Merged per day"
            />
          )}
        />
      </div>
      <div data-testid="cs-bars">
        <StatCard
          icon={GLYPH}
          title="Reviews"
          value={64}
          phase="ready"
          chart={(box) => (
            <MiniBars
              points={DAYS}
              height={box.height}
              axisLabels={LABELS}
              sentence="Reviews per day"
            />
          )}
        />
      </div>
      <div data-testid="cs-weeks">
        <StatCard
          icon={GLYPH}
          title="Time in queue"
          value={7.4}
          unit="h"
          phase="ready"
          chart={(box) => (
            <Sparkline
              points={WEEKS.map((value, i) => ({ value, label: `W${41 + i}` }))}
              cap={12}
              format={(v) => `${v} h`}
              height={box.height}
              axisLabels={['W41', 'Weekly', 'W52']}
              sentence="Time in queue per week"
            />
          )}
        />
      </div>
      <div data-testid="cs-cell">
        <StatGroup variant="strip" label="Walking">
          <StatCell
            title="Walked"
            value={3}
            chart={(box) => (
              <MiniBars
                height={box.height}
                axisLabels={['Mon', 'Thu', 'Sun']}
                sentence="Walks this week"
                points={[
                  { value: 0, at: new Date('2026-12-07'), text: 'no walk' },
                  { value: null, at: new Date('2026-12-12'), text: 'upcoming' },
                ]}
              />
            )}
          />
          <StatCell title="Distance" value={12} unit="km" />
        </StatGroup>
      </div>
      <div data-testid="cs-image" className="w-48">
        <Sparkline points={DAYS} height={32} sentence="Latency, last 14 days" />
      </div>
      <div data-testid="cs-dense" style={{ width: 320, maxWidth: '100%' }}>
        <Dense />
      </div>
      <div data-testid="cs-wide" className="w-full">
        <MiniBars points={[3, 5, 2, 6, 4]} height={48} sentence="Builds per day" />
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
