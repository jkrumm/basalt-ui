import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { BarList } from 'basalt-ui/cards'
import { Bars, ChartCard, useChartFocus } from 'basalt-ui/charts'
import type { BarsSeries } from 'basalt-ui/charts'
import { CardGrid } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { SERVED_SERIES } from '../series'
import { FIRST_TRY, HOUR_MS, KIND_NAMES, MODELS, MODEL_NAMES, weekNamed } from '../router-week'
import { FIRST_MODELS, summarize } from '../router-week-summary'
import type { Hour } from '../router-week-summary'

const WEEK = summarize(weekNamed(undefined))
/** A kind's series is the model tried first for it. */
const MODEL_OF = new Map<string, string>(Object.entries(FIRST_TRY))
const SERIES: readonly BarsSeries<Hour>[] = FIRST_MODELS.map((model) => ({
  mark: 'bar',
  key: model,
  label: MODEL_NAMES[model],
  color: SERVED_SERIES[model],
  y: (h) => (h.requests === 0 ? null : (h.from[model] / h.requests) * 100),
}))

/**
 * A router week (demo/router-week) through the shipped join: a `BarList` of request kinds beside
 * hourly bars stacked by the model tried first. Each kind stands for its first-try model, so
 * `focus={{ focus, series }}` joins the list to the chart with no adapter.
 */
export function BarsBySeries(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const pct = (fraction: number): string => f.percent(fraction, { maximumFractionDigits: 0 })
  const hourText = (h: Hour): string =>
    `${f.date(h.at, 'weekday')} ${f.time(h.at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`
  const focus = useChartFocus(WEEK.hours, {
    announce: (h) => {
      const when = hourText(h)
      return t`${when}: ${h.fallbacks} of ${h.requests} fell back`
    },
  })
  const hourRate = (h: Hour): string => {
    const when = hourText(h)
    const rate = pct(h.requests === 0 ? 0 : h.fallbacks / h.requests)
    return t`${when}: ${rate} fell back`
  }
  const requests = f.number(WEEK.requests)
  const first = WEEK.hours[0]?.at.getTime() ?? 0
  const dayStarts = Array.from({ length: 7 }, (_, d) => new Date(first + d * 24 * HOUR_MS))
  return (
    <CardGrid min="regular">
      <ChartCard
        title={t`Fallbacks per hour`}
        subtitle={t`By the model tried first, UTC`}
        height="tall"
        figure={{
          value: pct(WEEK.rate),
          unit: t`fell back`,
          period: focus.readout(t`of ${requests} requests`, hourRate),
        }}
        chart={(box) => (
          <Bars
            label={t`Requests that fell back each hour, as a percentage of that hour's requests, stacked by the model tried first`}
            data={WEEK.hours}
            height={box.height}
            focus={focus}
            tooltip={false}
            x={{
              value: (h) => h.at,
              ticks: dayStarts,
              format: (x) => f.date(new Date(x), 'weekday'),
            }}
            y={{ title: t`Fell back, % of requests`, format: (v) => `${f.number(v)}%` }}
            series={SERIES}
          />
        )}
      />
      <BarList
        title={t`Served by model`}
        subtitle={t`Requests by kind; a kind stands for the model tried first`}
        bodyRows={4}
        focus={{ focus, series: (row) => MODEL_OF.get(row.key ?? '') ?? '' }}
        series={MODELS.map((model) => ({
          key: model,
          label: MODEL_NAMES[model],
          color: SERVED_SERIES[model],
        }))}
        items={WEEK.kinds.map((row) => ({
          key: row.kind,
          label: t(KIND_NAMES[row.kind]),
          value: row.requests,
          parts: row.parts,
        }))}
      />
    </CardGrid>
  )
}
