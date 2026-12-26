/**
 * The `charts-owner2-rerun` fixture (`v3-owner-2-rerun-kit-fixes`): the chart shapes the owner review 2
 * rerun found wrong. Entry of `charts-owner2-rerun.browser.test.ts`.
 *
 * Probes, each in a `data-testid` box: `or-stack` (three panels on one hour axis, the upper two with no
 * x tick labels: n04), `or-zero` (stacked bars with a day of zeros: the fleet overview) and `or-title`
 * (a chart with a y title, for the keyboard focus ring). `or-price` and `or-training` are two charts on
 * one cursor group with different date ranges (issue 11697).
 */
import { createRoot } from 'react-dom/client'
import { Bars } from '../../../src/charts/parts/bars'
import { CartesianChart } from '../../../src/charts/parts/cartesian'

const HOUR_MS = 3_600_000
type Hour = { at: Date; rain: number; wind: number; temp: number }
const HOURS: readonly Hour[] = Array.from({ length: 48 }, (_, i) => ({
  at: new Date(Date.UTC(2026, 10, 6) + i * HOUR_MS),
  rain: (i * 17) % 90,
  wind: 8 + ((i * 7) % 30),
  temp: 4 + ((i * 3) % 9),
}))
const DOMAIN: readonly [Date, Date] = [HOURS[0]!.at, HOURS[47]!.at]
const SIX_HOURLY = HOURS.filter((h) => h.at.getUTCHours() % 6 === 0).map((h) => h.at)

type Day = { day: Date; ok: number; failed: number }
const DAYS: readonly Day[] = [4, 3, 0, 5, 2, 1].map((n, i) => ({
  day: new Date(Date.UTC(2026, 10, 6 + i)),
  ok: n === 0 ? 0 : n - 1,
  failed: n === 0 ? 0 : 1,
}))

/** Two card-like charts on one cursor group with different date ranges (issue 11697). */
type Close = { at: Date; price: number; score: number }
const closes = (from: number, to: number): Close[] =>
  Array.from({ length: Math.floor((to - from) / (7 * 24 * HOUR_MS)) + 1 }, (_, i) => ({
    at: new Date(from + i * 7 * 24 * HOUR_MS),
    price: 200 * 1.012 ** i,
    score: 20 + ((i * 7) % 60),
  }))
const PRICE = closes(Date.UTC(2018, 0, 1), Date.UTC(2026, 8, 28))
const TRAINING = closes(Date.UTC(2023, 0, 2), Date.UTC(2026, 11, 21))

const blue = { light: 'var(--basalt-chart-1)', dark: 'var(--basalt-chart-1)' }
const red = { light: 'var(--basalt-chart-2)', dark: 'var(--basalt-chart-2)' }

const x = (ticks: readonly Date[]) => ({
  value: (d: Hour): Date => d.at,
  ticks,
  domain: DOMAIN,
})
const PANEL = 'min-h-0 [&>[data-basalt-chart]]:h-full'

function Fixture() {
  return (
    <main className="flex max-w-3xl min-w-0 flex-col gap-12 p-4 text-foreground">
      <section data-testid="or-stack" className="grid h-96 grid-rows-3">
        <div className={PANEL}>
          <CartesianChart
            label="Rain chance, %"
            height="fill"
            data={HOURS}
            x={x([])}
            y={{ title: 'Rain chance, %', domain: [0, 100], gutter: 36 }}
            series={[
              { mark: 'bar', key: 'rain', label: 'Rain', color: blue, y: (d: Hour) => d.rain },
            ]}
          />
        </div>
        <div className={PANEL}>
          <CartesianChart
            label="Wind, km/h"
            height="fill"
            data={HOURS}
            x={x([])}
            y={{ title: 'Wind, km/h', gutter: 36 }}
            series={[
              { mark: 'line', key: 'wind', label: 'Wind', color: blue, y: (d: Hour) => d.wind },
            ]}
          />
        </div>
        <div className={PANEL}>
          <CartesianChart
            label="Temperature, °C"
            height="fill"
            data={HOURS}
            x={x(SIX_HOURLY)}
            y={{ title: 'Temperature, °C', gutter: 36 }}
            series={[
              { mark: 'line', key: 'temp', label: 'Temp', color: blue, y: (d: Hour) => d.temp },
            ]}
          />
        </div>
      </section>
      <section data-testid="or-zero" className={`h-72 ${PANEL}`}>
        <Bars<Day>
          label="Deploys per day"
          height="fill"
          data={DAYS}
          x={{ value: (d) => d.day }}
          layout="stacked"
          series={[
            { mark: 'bar', key: 'ok', label: 'Succeeded', color: blue, y: (d) => d.ok },
            { mark: 'bar', key: 'failed', label: 'Failed', color: red, y: (d) => d.failed },
          ]}
        />
      </section>
      <section data-testid="or-title" className={`h-56 ${PANEL}`}>
        <CartesianChart
          label="Rain chance, %"
          height="fill"
          data={HOURS}
          x={x(SIX_HOURLY)}
          y={{ title: 'Rain chance, %', domain: [0, 100], gutter: 36 }}
          series={[
            { mark: 'bar', key: 'rain', label: 'Rain', color: blue, y: (d: Hour) => d.rain },
          ]}
        />
      </section>
      <div className="flex flex-col gap-12">
        <section data-testid="or-price" className={`h-56 ${PANEL}`}>
          <CartesianChart
            label="Price"
            height="fill"
            cursor="or-follow"
            data={PRICE}
            // Two ticks: on a phone a yearly axis leaves a date chip no room between its labels.
            x={{
              value: (d: Close): Date => d.at,
              ticks: [new Date(Date.UTC(2019, 0, 1)), new Date(Date.UTC(2025, 0, 1))],
            }}
            y={{ domain: [0, 100], title: 'Score' }}
            y2={{ scale: 'log', title: 'USD', format: (v) => `US$${Math.round(v)}` }}
            series={[
              { mark: 'line', key: 'score', label: 'Score', color: blue, y: (d: Close) => d.score },
              {
                mark: 'line',
                key: 'price',
                label: 'Price',
                color: red,
                axis: 'right',
                y: (d: Close) => d.price,
              },
            ]}
          />
        </section>
        <section data-testid="or-training" className={`h-56 ${PANEL}`}>
          <CartesianChart
            label="Training load"
            height="fill"
            cursor="or-follow"
            data={TRAINING}
            x={{ value: (d: Close): Date => d.at }}
            series={[
              { mark: 'line', key: 'score', label: 'Load', color: blue, y: (d: Close) => d.score },
            ]}
          />
        </section>
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
