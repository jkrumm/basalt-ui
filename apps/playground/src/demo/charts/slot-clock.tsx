import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import type { ChartStretch } from 'basalt-ui/charts'
import { useState } from 'react'
import type { ReactElement } from 'react'

const HOUR = 3_600_000
/** The reading: 24 hours up to here, so the first and the last hour are parts. */
const READ_AT = Date.UTC(2026, 10, 30, 10, 20)
/** The jobs at work as of the reading, beside each hour's mean. */
const AT_WORK_NOW = 9
/** One y gutter for the chart and its lanes, so an hour is one column in all of them. */
const GUTTER = 32

type Slot = {
  from: Date
  to: Date
  shipped: number
  atWork: number
  usual: number
  low: number
  high: number
  /** Per thing: it was the limit, it pressed, or neither. */
  memory: 'limit' | 'pressed' | null
  reviews: 'limit' | 'pressed' | null
}

const SHIPPED = [2, 4, 3, 1, 0, 2, 5, 3, 2, 6, 9, 7, 4, 3, 5, 8, 6, 2, 1, 0, 3, 4, 6, 5, 2]
const AT_WORK = [5, 6, 6, 4, 3, 3, 5, 7, 6, 8, 8, 7, 6, 6, 7, 8, 7, 5, 4, 3, 4, 5, 7, 6, 6]

const SLOTS: Slot[] = SHIPPED.map((shipped, i) => {
  const hour = Math.floor(READ_AT / HOUR) * HOUR - (SHIPPED.length - 1 - i) * HOUR
  return {
    from: new Date(Math.max(hour, READ_AT - 24 * HOUR)),
    to: new Date(Math.min(hour + HOUR, READ_AT)),
    shipped,
    atWork: AT_WORK[i] as number,
    usual: 2 + ((i * 3) % 7) / 2,
    low: 1 + ((i * 3) % 7) / 2,
    high: 3 + ((i * 3) % 7) / 2,
    memory: i >= 9 && i <= 11 ? 'limit' : i === 8 || i === 12 ? 'pressed' : null,
    reviews: i >= 11 && i <= 12 ? 'limit' : i === 16 ? 'pressed' : null,
  }
})

/**
 * Bars on a time axis (`x.end`): each hour is a slot, the two part hours are as wide as they are
 * long. A count is drawn as steps, the usual value of the hour as a thin line behind the bars, and
 * the value as of now as a dot at the right end. The lanes under it are presence: full height where
 * the thing was the limit, a foot where it pressed. The pointer writes each value on its mark
 * (`tooltip.at: 'marks'`); a press takes a slot, a drag its two ends.
 */
export function SlotClock(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const [picked, setPicked] = useState<Slot | null>(null)
  const [marked, setMarked] = useState<ChartStretch<Date> | null>(null)
  const clock = (at: Date): string =>
    f.time(at, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const stretch = marked ?? picked
  const x = { value: (s: Slot) => s.from, end: (s: Slot) => s.to, format: clock }
  const lanes = [
    { key: 'memory', label: t`Memory` },
    { key: 'reviews', label: t`Reviews` },
  ] as const
  return (
    <ChartCard
      title={t`Last 24 hours`}
      info={t`Jobs shipped per hour, jobs at work and the usual number. The dot counts those at work now. Press an hour or drag.`}
      figure={{
        value: f.number(SHIPPED.reduce((a, b) => a + b, 0)),
        unit: t`jobs shipped`,
        period:
          stretch === null ? t`the last 24 hours` : `${clock(stretch.from)} – ${clock(stretch.to)}`,
        periodMono: true,
      }}
      height="tall"
      chart={() => (
        <div className="grid h-full grid-rows-[minmax(0,1fr)_auto_auto]">
          {/* A row of its own: the chart fills it, and the two lanes below keep their height. */}
          <div className="grid min-h-0">
            <CartesianChart
              height="fill"
              label={t`Jobs by hour`}
              data={SLOTS}
              x={{ ...x, title: t`Jobs per hour` }}
              y={{ gutter: GUTTER }}
              series={[
                {
                  key: 'range',
                  label: t`Usual range`,
                  mark: 'band',
                  low: (s) => s.low,
                  high: (s) => s.high,
                },
                {
                  key: 'atWork',
                  label: t`At work`,
                  mark: 'line',
                  behind: true,
                  area: 'fade',
                  now: AT_WORK_NOW,
                  curve: 'stepAfter',
                  y: (s) => s.atWork,
                },
                {
                  key: 'usual',
                  label: t`Usual`,
                  mark: 'line',
                  behind: true,
                  weight: 'quiet',
                  curve: 'linear',
                  y: (s) => s.usual,
                },
                { key: 'shipped', label: t`Shipped`, mark: 'bar', y: (s) => s.shipped },
              ]}
              cursor="slot-clock"
              tooltip={{ at: 'marks' }}
              range={{ value: marked, onChange: setMarked }}
              selection={{ selected: picked, onSelect: setPicked }}
            />
          </div>
          {lanes.map((lane) => (
            <div key={lane.key}>
              <span className="text-xs text-muted-foreground">{lane.label}</span>
              <CartesianChart
                height={32}
                axes="x"
                label={lane.label}
                data={SLOTS}
                x={{ ...x, ticks: [] }}
                y={{ gutter: GUTTER, domain: [0, 1] }}
                series={[
                  {
                    key: lane.key,
                    label: lane.label,
                    mark: 'bar',
                    y: (s) => (s[lane.key] === null ? null : 1),
                    foot: (s) => s[lane.key] === 'pressed',
                  },
                ]}
                cursor="slot-clock"
                tooltip={false}
                range={{ value: marked, onChange: setMarked }}
              />
            </div>
          ))}
        </div>
      )}
    />
  )
}
