/**
 * Who: the owner of a house with an EV charger, a dynamic grid tariff and rooftop solar, checking in the evening.
 * Question: will the car be full by morning, is power expensive right now, and how much of the week did the house cover itself?
 * Figures: the charge now against full with the charging window, the price now against today's average with the cheap window, the 7-day self-sufficiency against its target.
 */
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { createFormat, useControl } from 'basalt-ui'
import type { HeadActions } from 'basalt-ui/cards'
import { CartesianChart, ChartCard, useChartFocus } from 'basalt-ui/charts'
import { shotState } from 'basalt-ui/data'
import { CardGrid, Facts, Page, PageAside } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { BASALT, alpha } from 'basalt-ui/tokens'
import { CarFront, ChevronRight, HousePlug, Zap } from 'lucide-react'
import type { ReactElement } from 'react'
import tokens from '../../../basalt.tokens'
import { AS_OF, NO_READING, clock, mean } from '../../../demo/reach-energy'
import type { EnergyReading } from '../../../demo/reach-energy'
import { energyQuery } from '../../../queries/reach-energy'

const MEASURE = tokens.series.reach.measure
const QUIET = tokens.series.reach.compare

const DETAIL_TITLES = { ev: 'EV charger', price: 'Grid price', solar: 'Self-sufficiency' } as const
type Detail = keyof typeof DETAIL_TITLES

/** The open detail lives in the address: a shared link opens the same panel. */
const store = defineControls({
  id: 'reach-energy',
  scope: 'page',
  fields: { detail: field.string('') },
})

const format = createFormat()
const euro = (v: number): string => format.money(v, 'EUR', { digits: 2 })

/** The chevron that opens a card's detail in the aside: the card's one action, so the card is never a link and a button at once. */
const openDetail = (detail: Detail, open: (value: string) => void): HeadActions => [
  {
    id: `open-${detail}`,
    label: `${DETAIL_TITLES[detail]} details`,
    icon: ChevronRight,
    display: 'icon',
    run: () => open(detail),
  },
]

function EnergyRoute(): ReactElement {
  const query = shotState(useQuery(energyQuery), { empty: NO_READING })
  const reading: EnergyReading = query.data ?? NO_READING
  const [detail, setDetail] = useControl(store.field.detail)
  const { charger, grid, solar } = reading

  const night = charger.plan.filter((h) => h.hour >= 24)
  const cheapest = night.reduce<(typeof night)[number] | undefined>(
    (best, h) => (best === undefined || h.price < best.price ? h : best),
    undefined,
  )
  const priceRows = [
    ...grid.hours,
    ...(grid.hours.length === 0 ? [] : [{ hour: 24, price: grid.hours.at(-1)?.price ?? 0 }]),
  ].map((h) => ({
    hour: h.hour,
    past: h.hour <= AS_OF.hour ? h.price : null,
    ahead: h.hour >= AS_OF.hour ? h.price : null,
  }))
  const now = grid.hours.find((h) => h.hour === AS_OF.hour)?.price ?? null
  const avg = mean(grid.hours.map((h) => h.price))
  const share = solar.days.length === 0 ? null : Math.round(mean(solar.days.map((d) => d.pct)))
  const onTarget = solar.days.filter((d) => d.pct >= solar.target).length
  const evFocus = useChartFocus(query.data?.charger.plan, {
    announce: (h) => `${clock(h.hour)}: charge ${h.charge}%, price ${euro(h.price)} per kWh`,
  })
  const priceFocus = useChartFocus(query.data === undefined ? undefined : priceRows, {
    announce: (h) =>
      `${clock(h.hour)}: ${euro(h.past ?? h.ahead ?? 0)} per kWh${h.hour > AS_OF.hour ? ', forecast' : ''}`,
  })
  const solarFocus = useChartFocus(query.data?.solar.days, {
    announce: (d) => `${d.key}: ${d.pct}% from solar`,
  })

  return (
    <Page area="reach-energy">
      <CardGrid min="regular">
        <ChartCard
          icon={CarFront}
          title="EV charger"
          subtitle={['Tonight', 'charge plan over price']}
          actions={openDetail('ev', setDetail)}
          height="short"
          layout="side"
          phase={query}
          empty={{
            cause: 'No charge plan yet. Plug the car in to plan tonight.',
            when: () => charger.plan.length === 0,
          }}
          figure={{
            value: charger.plan.length === 0 ? null : charger.now,
            unit: '%',
            delta: {
              value: `+${charger.target - charger.now} pts`,
              polarity: 'neutral',
              label: 'to full',
            },
            period: evFocus.readout(
              'now',
              (h) => `at ${clock(h.hour)}: ${h.charge}%, ${euro(h.price)}`,
            ),
            facts: [
              `Charging ${clock(charger.window[0])}–${clock(charger.window[1])}`,
              `ready ${clock(charger.readyAt)}`,
            ],
          }}
          chart={(box) => (
            <CartesianChart
              label="Planned battery charge from now to the morning, over the hourly price"
              data={charger.plan}
              height={box.height}
              cursor="reach-energy-ev"
              focus={evFocus}
              tooltip={false}
              x={{ value: (h) => h.hour, format: clock, ticks: [18, 24, 30] }}
              y={{ domain: [0, 100], format: (v) => `${v}%`, ticks: [0, 50, 100] }}
              y2={{ domain: [0, 0.4], format: euro, ticks: [0.2, 0.4] }}
              series={[
                {
                  mark: 'line',
                  key: 'charge',
                  label: 'Charge plan',
                  color: MEASURE,
                  dash: true,
                  y: (h) => h.charge,
                  format: (v) => `${v}%`,
                },
                {
                  mark: 'line',
                  key: 'price',
                  label: 'Price',
                  color: QUIET,
                  curve: 'stepAfter',
                  weight: 'quiet',
                  axis: 'right',
                  y: (h) => h.price,
                  format: euro,
                },
              ]}
              zones={[
                {
                  axis: 'x',
                  from: charger.window[0],
                  to: charger.window[1],
                  fill: alpha(BASALT.brand, 0.12),
                  label: 'Charging',
                },
              ]}
              refLines={[{ axis: 'x', value: AS_OF.hour, color: QUIET, label: 'now' }]}
            />
          )}
        />
        <ChartCard
          icon={Zap}
          title="Grid price"
          subtitle={['Today', '€/kWh']}
          actions={openDetail('price', setDetail)}
          height="short"
          layout="side"
          phase={query}
          empty={{ cause: 'No prices yet', when: () => grid.hours.length === 0 }}
          figure={{
            value: now,
            unit: '€/kWh',
            delta: {
              value: `+${Math.round(((now ?? avg) / avg - 1) * 100)}%`,
              polarity: 'up-bad',
              label: `vs ${format.number(avg, { digits: 2 })} avg today`,
            },
            period: priceFocus.readout(
              'now',
              (h) =>
                `at ${clock(h.hour)}: ${euro(h.past ?? h.ahead ?? 0)}${h.hour > AS_OF.hour ? ' forecast' : ''}`,
            ),
            facts:
              cheapest === undefined
                ? ['']
                : [
                    `Cheapest tonight ${format.number(cheapest.price, { digits: 2 })} from ${clock(cheapest.hour)}`,
                  ],
          }}
          chart={(box) => (
            <CartesianChart
              label="Grid price per hour today: the hours so far and the day-ahead forecast"
              data={priceRows}
              height={box.height}
              cursor="reach-energy-price"
              focus={priceFocus}
              tooltip={false}
              x={{
                value: (h) => h.hour,
                format: clock,
                ticks: [0, 6, 12, 18, 24],
              }}
              y={{ domain: [0, 0.4], format: (v) => format.number(v, { digits: 2 }) }}
              series={[
                {
                  mark: 'line',
                  key: 'past',
                  label: 'Price',
                  color: MEASURE,
                  curve: 'stepAfter',
                  y: (h) => h.past,
                  format: euro,
                },
                {
                  mark: 'line',
                  key: 'ahead',
                  label: 'Forecast',
                  color: MEASURE,
                  curve: 'stepAfter',
                  dash: true,
                  y: (h) => h.ahead,
                  format: euro,
                  getMarker: (h) => (h.hour === AS_OF.hour ? {} : null),
                },
              ]}
              zones={[
                {
                  axis: 'x',
                  from: grid.cheap[0],
                  to: grid.cheap[1],
                  fill: alpha(BASALT.good, 0.12),
                  label: 'Cheap',
                },
              ]}
              refLines={[
                {
                  value: avg,
                  color: QUIET,
                  dashed: true,
                  label: `avg ${format.number(avg, { digits: 2 })}`,
                  labelAt: 'end-below',
                },
                { axis: 'x', value: AS_OF.hour, color: QUIET, label: 'now' },
              ]}
            />
          )}
        />
        <ChartCard
          icon={HousePlug}
          title="Self-sufficiency"
          subtitle={['Last 7 days', 'share of use from solar']}
          actions={openDetail('solar', setDetail)}
          height="short"
          layout="side"
          phase={query}
          empty={{ cause: 'No solar days logged yet', when: () => solar.days.length === 0 }}
          figure={{
            value: share,
            unit: '%',
            delta: {
              value: `+${(share ?? solar.before) - solar.before} pts`,
              polarity: 'up-good',
              label: 'vs prior 7 days',
            },
            period: solarFocus.readout('7-day mean', (d) => `${d.key}: ${d.pct}%`),
            facts: [`${onTarget} of ${solar.days.length} days on target`],
          }}
          chart={(box) => (
            <CartesianChart
              label="Share of the house's use covered by solar, per day, against the target"
              data={solar.days}
              height={box.height}
              cursor="reach-energy-solar"
              focus={solarFocus}
              tooltip={false}
              x={{ value: (d) => d.key }}
              y={{ domain: [0, 100], format: (v) => `${v}%`, ticks: [0, 50, 100] }}
              series={[
                {
                  mark: 'bar',
                  key: 'pct',
                  label: 'Self-sufficiency',
                  color: QUIET,
                  y: (d) => d.pct,
                  format: (v) => `${v}%`,
                  opacity: (d) => (d.pct < solar.target ? 0.45 : 1),
                  highlight: (d) => d.today,
                  values: (v, d) => (d.today ? `${v}%` : ''),
                },
              ]}
              refLines={[
                {
                  value: solar.target,
                  color: QUIET,
                  dashed: true,
                  label: `target ${solar.target}%`,
                },
              ]}
            />
          )}
        />
      </CardGrid>
      <PageAside
        title={detail === '' ? 'Details' : (DETAIL_TITLES[detail as Detail] ?? 'Details')}
        state={store.field.detail}
      >
        <Facts
          rows={
            detail === 'ev'
              ? [
                  { label: 'Charge now', value: `${charger.now}%` },
                  {
                    label: 'Energy to add',
                    value: `${format.number(((charger.target - charger.now) / 100) * charger.capacity, { digits: 1 })} kWh`,
                  },
                  {
                    label: 'Window',
                    value: `${clock(charger.window[0])}–${clock(charger.window[1])}`,
                  },
                  { label: 'Ready by', value: clock(charger.readyAt) },
                ]
              : detail === 'price'
                ? grid.hours
                    .filter((h) => h.hour >= AS_OF.hour)
                    .map((h) => ({ label: clock(h.hour), value: euro(h.price) }))
                : solar.days.map((d) => ({ label: d.key, value: `${d.pct}%` }))
          }
        />
      </PageAside>
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/energy')({
  staticData: { title: 'Energy' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: EnergyRoute,
})
