// Who opens it: the head of growth, at the start of a month.
// The question: are inbound leads growing against last year, and how fast?
// The figures that answer: this year's total with its change on last year, and the trend's slope a period.
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useControl, useFormat } from 'basalt-ui'
import { CartesianChart, ChartCard, lineY, useChartFocus } from 'basalt-ui/charts'
import type { Series } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { RefreshCw, SlidersHorizontal } from 'lucide-react'
import type { ReactElement } from 'react'
import tokens from '../../../basalt.tokens'
import { label } from '../../../demo/i18n'
import {
  AS_OF,
  NOW,
  PERIOD_LONG,
  PERIOD_SHORT,
  YEAR,
  linearTrend,
  movingAverage,
} from '../../../demo/reach-inbound-leads'
import type { LeadPeriod } from '../../../demo/reach-inbound-leads'
import { inboundLeadsQuery } from '../../../queries/reach-inbound-leads'

const COLOR = tokens.series.reach
const TREND = tokens.series.reachInboundLeads.trend

/** The grain, the trend and the display layers live in the address: a shared link opens the same view. */
const store = defineControls({
  id: 'reach-inbound-leads',
  scope: 'page',
  fields: {
    prior: field.boolean(true),
    points: field.boolean(true),
    fill: field.boolean(true),
    smooth: field.boolean(true),
  },
  widgets: {
    leads: {
      grain: field
        .enum(['month', 'quarter'], 'month')
        .labels({ month: label(msg`Month`), quarter: label(msg`Quarter`) }),
      trend: field.enum(['none', 'linear', 'average'], 'linear').labels({
        none: label(msg`No trend`),
        linear: label(msg`Linear trend`),
        average: label(msg`Moving average`),
      }),
    },
  },
})

const W = store.widget.leads
const PRIOR_YEAR = YEAR - 1

function InboundLeadsRoute(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const [grain] = useControl(W.grain)
  const [trend] = useControl(W.trend)
  const [showPrior] = useControl(store.field.prior)
  const [points] = useControl(store.field.points)
  const [fill] = useControl(store.field.fill)
  const [smooth] = useControl(store.field.smooth)
  const live = useQuery(inboundLeadsQuery(grain))
  const query = shotState(live)
  const rows = query.data
  const focus = useChartFocus(rows, {
    announce: (p) => {
      const name = t(PERIOD_LONG[p.name])
      const leadCount = f.number(p.leads)
      const priorCount = f.number(p.prior)
      return t`${name}: ${leadCount} leads in ${YEAR}, ${priorCount} in ${PRIOR_YEAR}`
    },
  })

  const total = rows?.reduce((sum, p) => sum + p.leads, 0)
  const prior = rows?.reduce((sum, p) => sum + p.prior, 0)
  const ready = total !== undefined && prior !== undefined && prior > 0
  const first = rows?.at(0)
  const last = rows?.at(-1)
  const firstLabel = first === undefined ? '' : t(PERIOD_SHORT[first.label])
  const lastLabel = last === undefined ? '' : t(PERIOD_SHORT[last.label])
  const span = rows === undefined ? '' : t`${firstLabel} to ${lastLabel} ${YEAR}`
  const yStep = grain === 'month' ? 200 : 500
  const peak = Math.max(...(rows ?? []).map((p) => Math.max(p.leads, p.prior)))
  const yTicks = [0, 1, 2, 3, 4].map((n) => n * yStep).filter((v) => v <= peak)
  const curve = smooth ? ('monotone' as const) : ('linear' as const)
  const change = (p: LeadPeriod): string =>
    `${p.leads >= p.prior ? '+' : '\u2212'}${f.percent(Math.abs(p.leads / p.prior - 1), { maximumFractionDigits: 1 })}`

  const series: Series<LeadPeriod>[] = [
    {
      mark: 'line',
      key: 'leads',
      label: String(YEAR),
      color: COLOR.measure,
      y: (p) => p.leads,
      curve,
      weight: 'strong',
      ...(fill ? { area: 'fade' as const } : {}),
      getMarker: () => (points ? {} : null),
    },
  ]
  if (showPrior)
    series.push({
      mark: 'line',
      key: 'prior',
      label: String(YEAR - 1),
      color: COLOR.compare,
      y: (p) => p.prior,
      curve,
      weight: 'quiet',
      getMarker: () => (points ? { r: 3 } : null),
    })
  const fit = rows === undefined ? null : linearTrend(rows)
  const sign = fit === null || fit.slope >= 0 ? '+' : '−'
  const rate = fit === null ? '' : f.number(Math.abs(Math.round(fit.slope)))
  const slope =
    fit === null
      ? ''
      : grain === 'month'
        ? t`${sign}${rate} leads a month`
        : t`${sign}${rate} leads a quarter`
  if (trend === 'linear' && fit !== null)
    series.push({
      mark: 'custom',
      key: 'trend',
      label: t`Linear trend, ${slope}`,
      color: TREND,
      swatch: 'line',
      dash: true,
      tooltip: false,
      y: fit.at,
      draw: ({ rows: drawn, ink }) => [
        lineY(drawn, { x: (p) => p.label, y: fit.at, stroke: ink(), strokeDasharray: '4 4' }),
      ],
    })
  if (trend === 'average' && rows !== undefined) {
    const mean = movingAverage(rows)
    series.push({
      mark: 'custom',
      key: 'average',
      label: t`3-period average`,
      color: TREND,
      swatch: 'line',
      dash: true,
      tooltip: false,
      y: mean,
      draw: ({ rows: drawn, ink }) => [
        lineY(
          drawn.filter((p) => mean(p) !== null),
          { x: (p) => p.label, y: (p) => mean(p) ?? 0, stroke: ink(), strokeDasharray: '4 4' },
        ),
      ],
    })
  }

  const priorText = prior === undefined ? '' : f.number(prior)
  const totalText = total === undefined ? '' : f.number(total)
  const copySummaryText = ready
    ? t`Inbound leads ${YEAR}: ${totalText}, ${priorText} in ${PRIOR_YEAR}`
    : ''
  const chartLabel =
    grain === 'month'
      ? t`Inbound leads per month, ${YEAR} against ${PRIOR_YEAR}`
      : t`Inbound leads per quarter, ${YEAR} against ${PRIOR_YEAR}`
  return (
    <Page area="reach-inbound-leads">
      <ChartCard
        title={t`Inbound leads`}
        subtitle={t`Web forms, chat and demo requests`}
        controls={filterSlot([
          spec(W.grain, t`Grain`, { as: 'segmented' }),
          spec(W.trend, t`Trend`),
        ])}
        actions={[
          {
            kind: 'checks',
            id: 'display',
            label: t`Display`,
            icon: SlidersHorizontal,
            items: [
              { label: t`Compare with ${PRIOR_YEAR}`, handle: store.field.prior },
              { label: t`Data points`, handle: store.field.points },
              { label: t`Area fill`, handle: store.field.fill },
              { label: t`Smooth curve`, handle: store.field.smooth },
            ],
          },
          {
            id: 'refresh',
            label: t`Refresh`,
            icon: RefreshCw,
            display: 'icon',
            run: () => void live.refetch(),
          },
        ]}
        menu={[
          {
            id: 'copy-summary',
            label: t`Copy summary`,
            run: () => void navigator.clipboard?.writeText(ready ? copySummaryText : ''),
          },
          {
            id: 'copy-link',
            label: t`Copy link`,
            run: () => void navigator.clipboard?.writeText(window.location.href),
          },
        ]}
        expand
        csv={{
          filename: `inbound-leads-${grain}`,
          columns: [
            {
              label: grain === 'month' ? t`Month` : t`Quarter`,
              values: (rows ?? []).map((p) => p.at),
            },
            { label: t`Leads ${YEAR}`, values: (rows ?? []).map((p) => p.leads) },
            { label: t`Leads ${PRIOR_YEAR}`, values: (rows ?? []).map((p) => p.prior) },
          ],
        }}
        phase={query}
        empty={{
          cause: t`No inbound leads logged for ${YEAR} yet. They appear with the first form or chat.`,
        }}
        height="tall"
        figure={{
          value: ready ? total : null,
          unit: t`leads`,
          delta: ready
            ? {
                value: `+${f.percent(total / prior - 1, { maximumFractionDigits: 1 })}`,
                polarity: 'up-good',
                label: t`vs ${priorText} in ${PRIOR_YEAR}`,
              }
            : { value: '', polarity: 'neutral', label: '' },
          period: focus.readout(span, (p) => {
            const name = t(PERIOD_LONG[p.name])
            const leadCount = f.number(p.leads)
            if (!showPrior) return t`${name}: ${leadCount}`
            const priorCount = f.number(p.prior)
            return t`${name}: ${leadCount} vs ${priorCount}, ${change(p)}`
          }),
        }}
        footer={[{ label: t`Updated`, value: f.relative(AS_OF, NOW), mono: true }]}
        chart={(box) =>
          rows === undefined ? null : (
            <CartesianChart
              label={chartLabel}
              data={rows}
              x={{
                value: (p) => p.label,
                format: (key) => t(PERIOD_SHORT[key]),
                ticks: rows.map((p) => p.label),
              }}
              y={{ domain: { floor: 0, pad: 0.08 }, ticks: yTicks }}
              series={series}
              focus={focus}
              tooltip={false}
              height={box.height}
            />
          )
        }
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/inbound-leads')({
  staticData: { title: label(msg`Inbound leads`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: InboundLeadsRoute,
})
