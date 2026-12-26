/**
 * The `cards-group` fixture (docs/v3/issues/g1/v3-cards-1-statgroup.json): `StatGroup`, `StatCell`
 * and `DataPanel` on their own markup, no shell and no provider. Entry of `cards-group.browser.test.ts`.
 *
 * Probes, each a `data-testid` box around one composite:
 * - `cg-strip-<ready|loading|stale|empty|error|forbidden|not-found|throw>`: the same six cells in a
 *   strip, one phase per strip (`throw` is a chart slot that throws);
 * - `cg-strip-230`: the six ready cells in a strip 1379 px wide (the grid sits 1 px left of the
 *   card, so it is 1380), so each is 230 px, inside a horizontal scroller so the page does not widen;
 * - `cg-strip-fleet`: the owner's four fleet figures, each with an icon, a delta that names its
 *   base or a verdict, and a trend: the structured strip at the page's own width;
 * - `cg-strip-trends`, `cg-trend-lone`: a cell whose rows carry micro trends, in a strip and alone;
 * - `cg-strip-long-value`: a row whose value is longer than its cell, two cells to a strip;
 * - `cg-cards`, `cg-cards-one`: the cards variant with five cells and with one;
 * - `cg-strip-subs`: one delta cell and two cells that declare only a `sub`;
 * - `cg-strip-three`, `cg-cards-three`: three cells each, whose last line two tracks leave half empty;
 * - `cg-strip-failed-long`: the six cells failing alike under a group label long enough to wrap the
 *   one shared message at a phone width;
 * - `cg-strip-lifts`: four cells failing alike, two to a line on a phone, under one message and one Retry;
 * - `cg-strip-own-errors`: four cells each with its own error line and Retry;
 * - `cg-panel-<ready|loading|stale|empty|error|forbidden|not-found|throw>`: one panel per phase,
 *   `throw` being a body slot that throws.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { DataPanel } from '../../../src/cards/data-panel'
import { StatCell } from '../../../src/cards/stat-cell'
import { StatGroup } from '../../../src/cards/stat-group'
import type { StatCellElement } from '../../../src/cards/stat-group'
import type { StatCellProps } from '../../../src/cards/stat-cell'
import type { DataPanelProps } from '../../../src/cards/contract'

const PROBES = [
  'ready',
  'loading',
  'stale',
  'empty',
  'error',
  'forbidden',
  'not-found',
  'throw',
] as const
type Probe = (typeof PROBES)[number]

const retry = (): undefined => undefined

/** The series color the Upstream figure belongs to; the browser test reads it back per scheme. */
const UPSTREAM = { light: '#0b6bcb', dark: '#5aa9f0' }

const phaseOf = (probe: Probe): Pick<StatCellProps, 'phase' | 'empty'> => {
  if (probe === 'loading' || probe === 'stale') return { phase: probe }
  if (probe === 'error') return { phase: { tag: 'error', retry } }
  if (probe === 'forbidden') return { phase: { tag: 'error', kind: 'forbidden' } }
  if (probe === 'not-found') return { phase: { tag: 'error', kind: 'not-found', retry } }
  if (probe === 'empty') return { empty: { cause: 'No readings in this range' } }
  // A frame prints `data-phase` only when it is fed one, so the ready probe passes its phase too.
  if (probe === 'ready') return { phase: 'ready' }
  return {}
}

const sparkline = (height: number | 'fill'): ReactElement => (
  <svg width="100%" height={height === 'fill' ? 28 : height} aria-hidden="true">
    <polyline
      points="0,20 40,12 80,16 120,6 160,10 200,4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
)

const glyph = ({ className }: { className?: string }): ReactElement => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
  </svg>
)

const trend = (box: { height: number | 'fill' }): ReactElement => sparkline(box.height)
const BASE = 'vs prior 7 days'

/** The fleet overview's four figures, as the owner's review named them. */
const fleet = (): StatCellElement[] => [
  <StatCell
    key="services"
    icon={glyph}
    title="Services healthy"
    value="5 / 6"
    status={{ tone: 'warn', label: '1 degraded' }}
    chart={trend}
  />,
  <StatCell
    key="deploys"
    icon={glyph}
    title="Deploys"
    value={164}
    delta={{ value: '+12%', polarity: 'up-good', label: BASE }}
    chart={trend}
  />,
  <StatCell
    key="failure"
    icon={glyph}
    title="Failure rate"
    value="11.0"
    unit="%"
    delta={{ value: '+2.4 pts', polarity: 'up-bad', label: BASE }}
    chart={trend}
  />,
  <StatCell
    key="median"
    icon={glyph}
    title="Median duration"
    value={174}
    unit="s"
    delta={{ value: '-14 s', polarity: 'up-bad', label: BASE }}
    chart={trend}
  />,
]

/** A Fitness cell: three rows, two with a micro trend (Issue 5462). */
const fitness = (
  <StatCell
    key="fitness"
    title="Fitness"
    value={53.2}
    rows={[
      {
        label: 'RHR',
        value: '44 bpm',
        delta: { value: '-3 bpm', polarity: 'up-bad' },
        points: [48, 47, 47, 46, 45, 45, 44],
      },
      {
        label: 'HRV',
        value: '68 ms',
        delta: { value: '+4 ms', polarity: 'up-good' },
        points: [61, 63, 62, 66, 65, 67, 68],
      },
      { label: 'Load', value: 412 },
    ]}
  />
)

const boom = (): ReactElement => {
  throw new Error('the slot threw')
}

/** Six 230 px cells, incl. argo's recovery cell (meter, qualifier, definition and three rows). */
const cells = (probe: Probe): StatCellElement[] => {
  const phase = phaseOf(probe)
  const chart =
    probe === 'throw' ? boom : (box: { height: number | 'fill' }) => sparkline(box.height)
  return [
    <StatCell
      key="down"
      title="Downstream"
      value={412}
      unit="Mbit/s"
      delta={{ value: '+3%', polarity: 'up-good' }}
      sub="Measured 06:40"
      {...phase}
    />,
    <StatCell key="up" title="Upstream" swatch={UPSTREAM} value={44} unit="Mbit/s" {...phase} />,
    <StatCell
      key="recovery"
      title="Recovery"
      subtitle="7 day"
      info="Readiness from sleep and training load."
      value={82}
      unit="%"
      status={{ tone: 'good', label: 'Optimal' }}
      meter={{
        sentence: 'Recovery',
        value: 82,
        max: 100,
        zones: [
          { to: 40, tone: 'bad', label: 'Low' },
          { to: 70, tone: 'warn', label: 'Fair' },
          { to: 100, tone: 'good', label: 'Optimal' },
        ],
      }}
      rows={[
        { label: 'HRV', value: '64 ms' },
        {
          label: 'Resting heart rate',
          value: '48 bpm',
          delta: { value: '-2', polarity: 'up-bad' },
        },
        { label: 'Sleep debt', value: '0.4 h', bar: { value: 0.4, max: 8 } },
      ]}
      sub="Updated 06:40"
      href="#recovery"
      {...phase}
    />,
    <StatCell
      key="sleep"
      title="Sleep, with a label long enough to need truncating"
      value="7 h 12 m"
      chart={chart}
      sub="Last night"
      onClick={() => undefined}
      {...phase}
    />,
    <StatCell
      key="strain"
      title="Strain"
      value={14.2}
      rows={[
        { label: 'Mon', value: 12 },
        { label: 'Tue', value: 15 },
        { label: 'Wed', value: 9 },
        { label: 'Thu', value: 18 },
      ]}
      {...phase}
    />,
    <StatCell key="load" title="Load" value={null} {...phase} />,
  ]
}

const panelProps = (probe: Probe): DataPanelProps => ({
  title: 'Open pull requests',
  subtitle: 'by age',
  info: 'Pull requests with no merge yet.',
  bodySize: { rows: 5 },
  body:
    probe === 'throw'
      ? boom
      : (box) => (
          <ul className="m-0 list-none p-0" style={{ height: box.height }}>
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="flex h-8 items-center text-sm">{`Pull request ${i + 1}`}</li>
            ))}
          </ul>
        ),
  ...phaseOf(probe),
})

const LIFTS = ['Bench Press', 'Squat', 'Deadlift', 'Overhead Press'] as const

/** The four lifts' one retry of their own: cells that share it draw one button under the message. */
const liftsRetry = (): undefined => undefined

function Fixture(): ReactElement {
  return (
    // theme-allow -- the wrappers are the probe's payload (composites in a responsive page)
    <main lang="en" className="flex flex-col gap-6 p-4 text-foreground">
      {PROBES.map((probe) => (
        <div key={probe} data-testid={`cg-strip-${probe}`}>
          <StatGroup variant="strip" label="Link health">
            {cells(probe)}
          </StatGroup>
        </div>
      ))}
      <div
        // The scroller is a keyboard stop (axe: scrollable-region-focusable) and is named.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="region"
        aria-label="A strip wider than the page"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="overflow-x-auto focus-ring"
      >
        <div data-testid="cg-strip-230" className="w-[1379px]">
          <StatGroup variant="strip" label="Link health, 230 px">
            {cells('ready')}
          </StatGroup>
        </div>
      </div>
      <div data-testid="cg-strip-failed-long">
        <StatGroup
          variant="strip"
          label="Cross-region link health for every edge location in the fleet"
        >
          {cells('error')}
        </StatGroup>
      </div>
      <div data-testid="cg-strip-lifts">
        <StatGroup variant="strip" label="Estimated 1RM per lift">
          {LIFTS.map((lift) => (
            <StatCell key={lift} title={lift} phase={{ tag: 'error', retry: liftsRetry }} />
          ))}
        </StatGroup>
      </div>
      <div data-testid="cg-strip-own-errors">
        <StatGroup variant="strip" label="Lifts that fail apart">
          {LIFTS.map((lift) => (
            <StatCell
              key={lift}
              title={lift}
              // Its own retry function: cells that share one draw one button between them.
              phase={{ tag: 'error', retry: () => {}, message: `The ${lift} sheet timed out` }}
            />
          ))}
        </StatGroup>
      </div>
      <div data-testid="cg-strip-fleet">
        <StatGroup variant="strip" label="Fleet health">
          {fleet()}
        </StatGroup>
      </div>
      <div data-testid="cg-strip-status" className="max-w-192">
        <StatGroup variant="strip" label="Line status">
          <StatCell
            title="Internet"
            value="Up"
            status={{ tone: 'good', label: 'checked < 1 min ago' }}
            rows={[
              { label: 'Latency', value: '12 ms' },
              { label: 'Loss', value: '0 %' },
            ]}
          />
          <StatCell title="Router" value="Up" status={{ tone: 'good', label: 'ok' }} />
          <StatCell
            title="Downstream"
            value={412}
            unit="Mbit/s"
            status={{ tone: 'warn', label: 'below the booked rate since the last resync' }}
          />
          <StatCell title="Upstream" value={44} unit="Mbit/s" />
          <StatCell
            title="Link"
            value={12}
            status={{ tone: 'bad', label: 'Verbindungsunterbrechung' }}
          />
        </StatGroup>
      </div>
      <div data-testid="cg-strip-trends">
        <StatGroup variant="strip" label="Fitness trends">
          {[fitness, ...fleet().slice(1)]}
        </StatGroup>
      </div>
      <div data-testid="cg-trend-lone">{fitness}</div>
      <div data-testid="cg-trend-tight" className="w-43">
        <StatCell
          title="Tight"
          value={48}
          rows={[{ label: 'Resting heart rate', value: '48 bpm', points: [51, 50, 49, 48] }]}
        />
      </div>
      <div data-testid="cg-strip-long-value">
        <StatGroup variant="strip" label="Readiness">
          <StatCell
            title="Readiness"
            value={72}
            rows={[
              { label: 'Driver', value: 'Fatigue debt 0.91 · recent session' },
              { label: 'Session', value: 'Pull-ups, 9 Dec' },
            ]}
          />
          <StatCell title="Volume" value={4200} unit="kg" />
        </StatGroup>
      </div>
      <div data-testid="cg-trend-long" className="w-43">
        <StatCell
          title="Tight"
          value={48}
          rows={[
            { label: 'Driver', value: 'Fatigue debt 0.91 · recent session', points: [3, 4, 2, 5] },
          ]}
        />
      </div>
      <div data-testid="cg-strip-subs">
        <StatGroup variant="strip" label="Company figures">
          <StatCell title="Revenue" value={412} delta={{ value: '+3%', polarity: 'up-good' }} />
          <StatCell title="Customers" value={164} sub="Paying today" />
          <StatCell title="Seats" value={1204} sub="Across all plans" />
        </StatGroup>
      </div>
      <div data-testid="cg-strip-three">
        <StatGroup variant="strip" label="Three figures">
          {fleet().slice(0, 3)}
        </StatGroup>
      </div>
      <div data-testid="cg-cards-three">
        <StatGroup variant="cards" label="Three cards">
          {cells('ready').slice(0, 3)}
        </StatGroup>
      </div>
      <div data-testid="cg-cards">
        <StatGroup variant="cards" label="Link health cards">
          {cells('ready').slice(0, 5)}
        </StatGroup>
      </div>
      <div data-testid="cg-cards-one">
        <StatGroup variant="cards" label="One card">
          <StatCell title="Downstream" value={412} unit="Mbit/s" />
        </StatGroup>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
        {PROBES.map((probe) => (
          <div key={probe} data-testid={`cg-panel-${probe}`}>
            <DataPanel {...panelProps(probe)} />
          </div>
        ))}
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
