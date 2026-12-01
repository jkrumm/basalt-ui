/**
 * Who: the owner of a house with an EV charger, a dynamic grid tariff and rooftop solar, checking in the evening.
 * Question: will the car be full by morning, is power expensive right now, and how much of the week did the house cover itself?
 * Figures: the charge now against full with the charging window, the price now against today's average with the cheap window, the 7-day self-sufficiency against its target.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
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
import { AS_OF, NO_READING, WEEKDAY_NAMES, clock, mean } from '../../../demo/reach-energy'
import type { EnergyReading } from '../../../demo/reach-energy'
import { label } from '../../../demo/i18n'
import { PRICE_UNIT } from '../../../demo/untranslated'
import { energyQuery } from '../../../queries/reach-energy'

const MEASURE = tokens.series.reach.measure
const QUIET = tokens.series.reach.compare

const DETAIL_TITLES = {
  ev: msg`EV charger`,
  price: msg`Grid price`,
  solar: msg`Self-sufficiency`,
} as const
type Detail = keyof typeof DETAIL_TITLES
type Translate = ReturnType<typeof useLingui>['t']

/** The open detail lives in the address: a shared link opens the same panel. */
const store = defineControls({
  id: 'reach-energy',
  scope: 'page',
  fields: { detail: field.string('') },
})

const format = createFormat()
const euro = (v: number): string => format.money(v, 'EUR', { digits: 2 })

/** The chevron that opens a card's detail in the aside: the card's one action, so the card is never a link and a button at once. */
const openDetail = (detail: Detail, open: (value: string) => void, t: Translate): HeadActions => {
  const title = t(DETAIL_TITLES[detail])
  return [
    {
      id: `open-${detail}`,
      label: t(msg`${title} details`),
      icon: ChevronRight,
      display: 'icon',
      run: () => open(detail),
    },
  ]
}

/** The aside's title for the open detail; a detail that names no card reads as `Details`. */
function asideTitle(detail: string, t: Translate): string {
  const title = DETAIL_TITLES[detail as Detail]
  return title === undefined ? t(msg`Details`) : t(title)
}

function EnergyRoute(): ReactElement {
  const { t } = useLingui()
  const query = shotState(useQuery(energyQuery), { empty: NO_READING })
  const reading: EnergyReading = query.data ?? NO_READING
  const [detail, setDetail] = useControl(store.field.detail)
  const { charger, grid, solar } = reading
  const toFull = charger.target - charger.now
  const chargeFrom = clock(charger.window[0])
  const chargeTo = clock(charger.window[1])
  const readyBy = clock(charger.readyAt)

  const night = charger.plan.filter((h) => h.hour >= 24)
  const cheapest = night.reduce<(typeof night)[number] | undefined>(
    (best, h) => (best === undefined || h.price < best.price ? h : best),
    undefined,
  )
  const cheapestPrice = cheapest === undefined ? '' : format.number(cheapest.price, { digits: 2 })
  const cheapestAt = cheapest === undefined ? '' : clock(cheapest.hour)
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
  const avgText = format.number(avg, { digits: 2 })
  const share = solar.days.length === 0 ? null : Math.round(mean(solar.days.map((d) => d.pct)))
  const onTarget = solar.days.filter((d) => d.pct >= solar.target).length
  const shareShift = (share ?? solar.before) - solar.before
  const dayCount = solar.days.length
  const solarTarget = solar.target
  const evFocus = useChartFocus(query.data?.charger.plan, {
    announce: (h) => {
      const time = clock(h.hour)
      const charge = h.charge
      const price = euro(h.price)
      return t`${time}: charge ${charge}%, price ${price} per kWh`
    },
  })
  const priceFocus = useChartFocus(query.data === undefined ? undefined : priceRows, {
    announce: (h) => {
      const time = clock(h.hour)
      const price = euro(h.past ?? h.ahead ?? 0)
      return h.hour > AS_OF.hour
        ? t`${time}: ${price} per kWh, forecast`
        : t`${time}: ${price} per kWh`
    },
  })
  const solarFocus = useChartFocus(query.data?.solar.days, {
    announce: (d) => {
      const day = t(WEEKDAY_NAMES[d.key])
      const pct = d.pct
      return t`${day}: ${pct}% from solar`
    },
  })

  return (
    <Page area="reach-energy">
      <CardGrid min="regular">
        <ChartCard
          icon={CarFront}
          title={t`EV charger`}
          subtitle={[t`Tonight`, t`charge plan over price`]}
          actions={openDetail('ev', setDetail, t)}
          height="short"
          layout="side"
          phase={query}
          empty={{
            cause: t`No charge plan yet. Plug the car in to plan tonight.`,
            when: () => charger.plan.length === 0,
          }}
          figure={{
            value: charger.plan.length === 0 ? null : charger.now,
            unit: '%',
            delta: {
              value: t`+${toFull} pts`,
              polarity: 'neutral',
              label: t`to full`,
            },
            period: evFocus.readout(t`now`, (h) => {
              const time = clock(h.hour)
              const charge = h.charge
              const price = euro(h.price)
              return t`at ${time}: ${charge}%, ${price}`
            }),
            facts: [t`Charging ${chargeFrom}–${chargeTo}`, t`ready ${readyBy}`],
          }}
          chart={(box) => (
            <CartesianChart
              label={t`Planned battery charge from now to the morning, over the hourly price`}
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
                  label: t`Charge plan`,
                  color: MEASURE,
                  dash: true,
                  y: (h) => h.charge,
                  format: (v) => `${v}%`,
                },
                {
                  mark: 'line',
                  key: 'price',
                  label: t`Price`,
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
                  label: t`Charging`,
                },
              ]}
              refLines={[{ axis: 'x', value: AS_OF.hour, color: QUIET, label: t`now` }]}
            />
          )}
        />
        <ChartCard
          icon={Zap}
          title={t`Grid price`}
          subtitle={[t`Today`, PRICE_UNIT]}
          actions={openDetail('price', setDetail, t)}
          height="short"
          layout="side"
          phase={query}
          empty={{ cause: t`No prices yet`, when: () => grid.hours.length === 0 }}
          figure={{
            value: now,
            unit: '€/kWh',
            delta: {
              value: `+${Math.round(((now ?? avg) / avg - 1) * 100)}%`,
              polarity: 'up-bad',
              label: t`vs ${avgText} avg today`,
            },
            period: priceFocus.readout(t`now`, (h) => {
              const time = clock(h.hour)
              const price = euro(h.past ?? h.ahead ?? 0)
              return h.hour > AS_OF.hour
                ? t`at ${time}: ${price} forecast`
                : t`at ${time}: ${price}`
            }),
            facts:
              cheapest === undefined
                ? ['']
                : [t`Cheapest tonight ${cheapestPrice} from ${cheapestAt}`],
          }}
          chart={(box) => (
            <CartesianChart
              label={t`Grid price per hour today: the hours so far and the day-ahead forecast`}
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
                  label: t`Price`,
                  color: MEASURE,
                  curve: 'stepAfter',
                  y: (h) => h.past,
                  format: euro,
                },
                {
                  mark: 'line',
                  key: 'ahead',
                  label: t`Forecast`,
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
                  label: t`Cheap`,
                },
              ]}
              refLines={[
                {
                  value: avg,
                  color: QUIET,
                  dashed: true,
                  label: t`avg ${avgText}`,
                  labelAt: 'end-below',
                },
                { axis: 'x', value: AS_OF.hour, color: QUIET, label: t`now` },
              ]}
            />
          )}
        />
        <ChartCard
          icon={HousePlug}
          title={t`Self-sufficiency`}
          subtitle={[t`Last 7 days`, t`share of use from solar`]}
          actions={openDetail('solar', setDetail, t)}
          height="short"
          layout="side"
          phase={query}
          empty={{ cause: t`No solar days logged yet`, when: () => solar.days.length === 0 }}
          figure={{
            value: share,
            unit: '%',
            delta: {
              value: t`+${shareShift} pts`,
              polarity: 'up-good',
              label: t`vs prior 7 days`,
            },
            period: solarFocus.readout(t`7-day mean`, (d) => {
              const day = t(WEEKDAY_NAMES[d.key])
              const pct = d.pct
              return t`${day}: ${pct}%`
            }),
            facts: [t`${onTarget} of ${dayCount} days on target`],
          }}
          chart={(box) => (
            <CartesianChart
              label={t`Share of the house's use covered by solar, per day, against the target`}
              data={solar.days}
              height={box.height}
              cursor="reach-energy-solar"
              focus={solarFocus}
              tooltip={false}
              x={{ value: (d) => d.key, format: (key) => t(WEEKDAY_NAMES[key]) }}
              y={{ domain: [0, 100], format: (v) => `${v}%`, ticks: [0, 50, 100] }}
              series={[
                {
                  mark: 'bar',
                  key: 'pct',
                  label: t`Self-sufficiency`,
                  color: QUIET,
                  y: (d) => d.pct,
                  format: (v) => `${v}%`,
                  opacity: (d) => (d.pct < solar.target ? 0.45 : 1),
                  values: (v, d) => (d.today ? `${v}%` : ''),
                },
              ]}
              refLines={[
                {
                  value: solar.target,
                  color: QUIET,
                  dashed: true,
                  label: t`target ${solarTarget}%`,
                },
              ]}
            />
          )}
        />
      </CardGrid>
      <PageAside title={asideTitle(detail, t)} state={store.field.detail}>
        <Facts
          rows={
            detail === 'ev'
              ? [
                  { label: t`Charge now`, value: `${charger.now}%` },
                  {
                    label: t`Energy to add`,
                    value: `${format.number(((charger.target - charger.now) / 100) * charger.capacity, { digits: 1 })} kWh`,
                  },
                  {
                    label: t`Window`,
                    value: `${clock(charger.window[0])}–${clock(charger.window[1])}`,
                  },
                  { label: t`Ready by`, value: readyBy },
                ]
              : detail === 'price'
                ? grid.hours
                    .filter((h) => h.hour >= AS_OF.hour)
                    .map((h) => ({ label: clock(h.hour), value: euro(h.price) }))
                : solar.days.map((d) => ({ label: t(WEEKDAY_NAMES[d.key]), value: `${d.pct}%` }))
          }
        />
      </PageAside>
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/energy')({
  staticData: { title: label(msg`Energy`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: EnergyRoute,
})
