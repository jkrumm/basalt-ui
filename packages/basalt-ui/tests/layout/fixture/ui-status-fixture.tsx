/**
 * The `ui-status` fixture (docs/v3/concepts/primitives-distribution.md section 4, rows 27-32): the
 * status, alert, progress and meter primitives on their own markup, no shell and no provider, the
 * page set to `de-DE` by an `IntlScope`. It is the entry the browser tier's `ui-status` story imports; the page renders itself on load.
 *
 * Probes, each carrying a `data-testid`:
 * - `ui-status-<tone>` and `ui-swatch-<n>`: a status per tone and three series swatches;
 * - `ui-alert-<tone>`: an alert per tone, `ui-alert-bad` with a long unbroken body;
 * - `ui-progress`: a bar at 40; `ui-progress-wait`: indeterminate; `ui-ring`: 42.5; `ui-ring-full`: 100;
 * - `ui-meter-zones`: three zones, 1.1 on 0..2; `ui-meter-hot`: 1.7; `ui-meter-null`: no value;
 *   `ui-meter-plain`: no zones, 30 of 100; `ui-meter-small`: the small size in every state, lying
 *   and upright, on the canvas and on a card.
 */
import { createRoot } from 'react-dom/client'
import type { MeterZone } from '../../../src/core/ports'
import { cn } from '../../../src/core/cn'
import { IntlScope } from '../../../src/core/provider-props'
import { Alert } from '../../../src/ui/alert'
import { Meter } from '../../../src/ui/meter'
import { Progress, Ring } from '../../../src/ui/progress'
import { Status, Swatch } from '../../../src/ui/status'
import { BASALT } from '../../../src/tokens'

const TONES = ['neutral', 'accent', 'good', 'warn', 'bad', 'info'] as const
const ZONES: [MeterZone, MeterZone, MeterZone] = [
  { to: 0.8, tone: 'info', label: 'Detraining' },
  { to: 1.3, tone: 'good', label: 'Optimal' },
  { to: 2, tone: 'bad', label: 'Overreaching' },
]
const SERIES = [BASALT.good, BASALT.warn, BASALT.bad] as const
const SMALL = [
  { name: 'iu', value: 74, state: undefined },
  { name: 'me', value: null, state: 'warning' },
  { name: 'me2', value: 92, state: 'warning' },
  { name: 'mac', value: 61, state: 'faint' },
  { name: 'vps', value: null, state: 'faint' },
] as const

function Fixture() {
  return (
    <IntlScope locale="de-DE">
      <main className="flex flex-col gap-8 p-4 text-foreground">
        <h1 className="text-lg font-medium">Status</h1>
        <section aria-label="Status" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {TONES.map((tone) => (
            <Status key={tone} tone={tone} data-testid={`ui-status-${tone}`}>
              {tone}
            </Status>
          ))}
          {SERIES.map((color, i) => (
            <span key={color} className="flex items-center gap-1.5 text-sm">
              <Swatch color={color} data-testid={`ui-swatch-${i}`} />
              Series {i + 1}
            </span>
          ))}
        </section>
        <section aria-label="Alerts" className="flex flex-col gap-3">
          {TONES.map((tone) => (
            <Alert
              key={tone}
              tone={tone}
              title={`${tone} title`}
              data-testid={`ui-alert-${tone}`}
              className="max-w-prose"
            >
              {tone === 'bad'
                ? 'Sync failed at step three because the upstream answered withanunbrokenverylongtokenthatmustwrapinsidethealertandnotpushthepagesidewaysatanywidth.'
                : 'Body text for the alert.'}
            </Alert>
          ))}
        </section>
        <section aria-label="Progress" className="flex flex-col gap-4">
          <Progress value={40} aria-label="Upload" data-testid="ui-progress" className="max-w-xs" />
          <Progress
            value={null}
            tone="info"
            aria-label="Import"
            data-testid="ui-progress-wait"
            className="max-w-xs"
          />
          <div className="flex items-center gap-4">
            <Ring value={42.5} sentence="Storage used" data-testid="ui-ring" />
            <Ring value={100} tone="good" sentence="Done" data-testid="ui-ring-full" />
            <Ring value={60} sentence="Countdown" label={false} data-testid="ui-ring-bare" />
          </div>
        </section>
        <section aria-label="Meters" className="flex max-w-xs flex-col gap-4">
          <Meter sentence="Load" value={1.1} max={2} zones={ZONES} data-testid="ui-meter-zones" />
          <Meter
            sentence="Load, high"
            value={1.7}
            max={2}
            zones={ZONES}
            data-testid="ui-meter-hot"
          />
          <Meter
            sentence="Load, no data"
            value={null}
            max={2}
            zones={ZONES}
            data-testid="ui-meter-null"
          />
          <Meter sentence="Disk" value={30} max={100} tone="warn" data-testid="ui-meter-plain" />
        </section>
        <section
          aria-label="Small meters"
          className="flex flex-col gap-2"
          data-testid="ui-meter-small"
        >
          {(['bg-background', 'bg-card'] as const).map((surface) => (
            <div
              key={surface}
              className={cn('flex w-fit max-w-full flex-wrap items-center gap-3 p-2', surface)}
            >
              {SMALL.map((sign) => (
                <Meter
                  key={sign.name}
                  size="sm"
                  name={sign.name}
                  sentence={`${sign.name}, ${sign.state ?? 'used'}`}
                  value={sign.value}
                  max={100}
                  target={80}
                  state={sign.state}
                  className="w-16"
                />
              ))}
              {SMALL.map((sign) => (
                <Meter
                  key={sign.name}
                  size="sm"
                  upright
                  sentence={`${sign.name}, ${sign.state ?? 'used'}, upright`}
                  value={sign.value}
                  max={100}
                  target={80}
                  state={sign.state}
                />
              ))}
            </div>
          ))}
        </section>
      </main>
    </IntlScope>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
