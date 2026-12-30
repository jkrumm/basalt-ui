/**
 * The story of one time axis: a clock, a band, a track, three lanes of limits and seven rows of
 * small bars under each other, all on one pair of gutters and one cursor group.
 */
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BandStrip, CartesianChart, IntervalTrack, MiniBars } from 'basalt-ui/charts'

const HOUR = 3_600_000
const FROM = Date.UTC(2026, 11, 28, 13)
const TO = FROM + 24 * HOUR
const DOMAIN = [new Date(FROM), new Date(TO)] as const
const CURSOR = 'clock'

type Slot = { from: Date; to: Date; shipped: number; atWork: number }

const SLOTS: Slot[] = Array.from({ length: 24 }, (_, i) => ({
  from: new Date(FROM + i * HOUR),
  to: new Date(FROM + (i + 1) * HOUR),
  shipped: 6 + ((i * 7) % 11),
  atWork: 10 + ((i * 5) % 9),
}))
const x = { value: (s: Slot) => s.from, end: (s: Slot) => s.to }

/** The room each width leaves for names on the left and figures on the right, px. */
const WIDE = window.innerWidth >= 1200
const NARROW = window.innerWidth < 600
const Y = {
  gutter: NARROW ? 40 : WIDE ? 160 : 112,
  gutterEnd: NARROW ? 8 : WIDE ? 200 : 72,
}

const LANES = [
  { key: 'memory', limit: [3, 4, 5], pressed: [2, 9], now: 0.4 },
  { key: 'merge', limit: [5, 14], pressed: [13, 15], now: 0.9 },
  { key: 'accounts', limit: [20], pressed: [19], now: 0 },
] as const

const PRODUCTS = ['Factory', 'basalt', 'Argo', 'Agent stack', 'Native Lab', 'Iris', 'The rest']

const at = (hour: number) => new Date(FROM + hour * HOUR)

function Story() {
  const [pressed, setPressed] = useState('')
  const press = (events: readonly { label: string }[]) =>
    setPressed(events.map((e) => e.label).join(', '))
  const events = [
    { at: at(3), label: 'Review by two', count: 2, onPress: press },
    { at: at(9), label: 'Merge line', tone: 'good' as const, onPress: press },
    // Nearer than 20 px at every width: one mark.
    { at: at(14), label: 'Ramp', count: 3, onPress: press },
    { at: at(14.1), label: 'Seats', tone: 'warn' as const, onPress: press },
    { at: at(21), label: 'Release 3.79' },
  ]
  return (
    <div className="flex flex-col gap-2 bg-background p-4 text-foreground">
      <div data-part="clock">
        <CartesianChart
          label="Shipped by hour"
          height={160}
          data={SLOTS}
          x={x}
          y={Y}
          series={[
            {
              key: 'atWork',
              label: 'At work',
              mark: 'line',
              curve: 'stepAfter',
              y: (s) => s.atWork,
            },
          ]}
          events={events}
          cursor={CURSOR}
          tooltip={false}
        />
      </div>
      <div data-part="band">
        <BandStrip
          label="Held back by"
          height={24}
          data={SLOTS}
          x={{ value: (s) => s.from, domain: DOMAIN }}
          y={Y}
          states={[
            { key: 'merge', label: 'Merge line', color: { light: 'teal', dark: 'teal' } },
            { key: 'memory', label: 'Memory', color: { light: 'peru', dark: 'peru' } },
          ]}
          getBand={(s) => ({ state: s.from.getUTCHours() % 5 < 2 ? 'memory' : 'merge' })}
          legend={false}
          tooltip={false}
          cursor={CURSOR}
        />
      </div>
      <div data-part="track">
        <IntervalTrack
          label="Steps"
          data={[
            { row: 'Plan', from: 2, to: 8 },
            { row: 'Land', from: 8, to: 9 },
          ]}
          getRow={(d) => d.row}
          getStart={(d) => at(d.from)}
          getEnd={(d) => at(d.to)}
          series={[{ key: 'step', label: 'Step', color: { light: 'gray', dark: 'gray' } }]}
          getSeries={() => 'step'}
          xDomain={DOMAIN}
          xStep={HOUR}
          y={Y}
          cursor={CURSOR}
          legend={false}
          tooltip={false}
        />
      </div>
      {LANES.map((lane) => (
        <div key={lane.key} data-part="lane">
          <CartesianChart
            label={lane.key}
            height={32}
            axes="x"
            data={SLOTS}
            x={{ ...x, ticks: [] }}
            y={{ ...Y, domain: [0, 1] }}
            series={[
              {
                key: lane.key,
                label: lane.key,
                mark: 'bar',
                now: lane.now,
                y: (s) => {
                  const h = (s.from.getTime() - FROM) / HOUR
                  const held = [...lane.limit, ...lane.pressed] as number[]
                  return held.includes(h) ? 1 : null
                },
                foot: (s) =>
                  (lane.pressed as readonly number[]).includes((s.from.getTime() - FROM) / HOUR),
              },
            ]}
            crosshair
            cursor={CURSOR}
            tooltip={false}
          />
        </div>
      ))}
      {PRODUCTS.map((name, row) => (
        <div key={name} data-part="row">
          <MiniBars
            sentence={`${name}, shipped by hour`}
            height={24}
            max={12}
            highlight={-1}
            points={SLOTS.map((s, i) => ({ value: 1 + ((i + row * 3) % 9), at: s.from }))}
            x={{ domain: DOMAIN, step: HOUR }}
            y={Y}
            cursor={CURSOR}
          />
        </div>
      ))}
      <output data-testid="pressed">{pressed}</output>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Story />
  </StrictMode>,
)
