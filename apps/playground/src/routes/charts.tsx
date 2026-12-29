import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'
import { CardGrid, Page } from 'basalt-ui/page'
import { filters, filter } from 'basalt-ui/controls'
import { CartesianChart, ChartCard, Heatmap, RangeNavigator, Waterfall } from 'basalt-ui/charts'
import type { ChartFigure, ChartWindowSpans, Series } from 'basalt-ui/charts'
import { defineControls, field, navTarget } from 'basalt-ui/router'
import { useMemo } from 'react'
import type { ReactElement } from 'react'
import { BASALT } from 'basalt-ui/tokens'
import { createFormat, useControl, useFormat } from 'basalt-ui'
import {
  DEPLOYS,
  dayContext,
  HOURS,
  INCOME_BRIDGE,
  INCOME_Q2,
  RHR_BASELINE,
  TRAINING,
  WEEKDAYS,
  WEIGHT_TARGET,
  WEIGH_INS,
  CUT_START,
  weekdayName,
} from '../demo/charts-gallery'
import type { DeployCell, TrainingDay, WeighIn } from '../demo/charts-gallery'
import {
  buildDays,
  DEFAULT_METRICS,
  HALVINGS,
  NO_SNAPSHOT,
  verdictOf as cycleVerdictOf,
} from '../demo/cbbi'
import type { Day } from '../demo/cbbi'
import { useFixture } from '../demo/fixture'
import { cbbiQuery } from '../queries/cbbi'
import { label } from '../demo/i18n'
import { CURRENCY_USD, QUARTER_Q2, SPAN_10Y, SPAN_1Y, SPAN_4Y, SPAN_6M } from '../demo/untranslated'
import { BarsBySeries } from '../demo/charts/bars-by-series'
import { DenseRequests } from '../demo/charts/dense'
import { FocusScopeSection } from '../demo/charts/focus-scope'
import { SlotClock } from '../demo/charts/slot-clock'
import { IntervalTrackSection } from '../demo/charts/interval-track'
import { ModelScatter } from '../demo/charts/scatter'
import { SmallMarks } from '../demo/charts/small-marks'
import { StripsSection } from '../demo/charts/strips'
import { UptimeStrip } from '../demo/charts/band-strip'

type Translate = ReturnType<typeof useLingui>['t']

const pair = (n: number): { light: string; dark: string } => ({
  light: `var(--basalt-chart-${n})`,
  dark: `var(--basalt-chart-${n})`,
})

/** The ink a reference rule takes: a threshold, not a series. */
const RULE = { light: BASALT.inkMuted, dark: BASALT.inkMuted }

const FORMAT = createFormat({ locale: 'en' })
const usd = (v: number): string =>
  FORMAT.number(v, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: v >= 10_000 ? 1 : 0,
    ...(v >= 10_000 && { notation: 'compact' }),
    signDisplay: 'auto',
  })
const percent = (v: number): string => `${FORMAT.number(v, { digits: 1, signed: true })}%`

/**
 * The window of the price history (a span back from the last close, or two days the brush or a
 * marked stretch set) and of the weigh-ins.
 */
const gallery = defineControls({
  id: 'charts',
  scope: 'page',
  fields: {
    window: field
      .range({ presets: ['6m', '1y', '4y', '10y', 'all'], fallback: 'all', custom: true })
      .labels({
        '6m': SPAN_6M,
        '1y': SPAN_1Y,
        '4y': SPAN_4Y,
        '10y': SPAN_10Y,
        all: label(msg`All`),
        custom: label(msg`Custom`),
      }),
  },
  widgets: {
    // The weight card's own switch. An enum, not a range: a range claims the `from` and `to` params.
    weight: {
      range: field
        .enum(['30d', 'all'], 'all')
        .labels({ '30d': label(msg`Last 30 days`), all: label(msg`All`) }),
    },
  },
})

const SPANS: ChartWindowSpans<'6m' | '1y' | '4y' | '10y' | 'all'> = {
  '6m': 182,
  '1y': 365,
  '4y': 1461,
  '10y': 3652,
  all: 'all',
}

// #region price-cycle
/** A reading of the index that has a confidence: the card colors the price by it. */
type ScoredDay = Day & { score: number }

const scored = (day: Day): day is ScoredDay => day.score !== null

function priceSeriesOf(t: Translate): Series<ScoredDay>[] {
  return [
    {
      mark: 'line',
      key: 'score',
      label: t(msg`Cycle score`),
      color: pair(5),
      y: (d) => d.score,
      weight: 'quiet',
      area: 'fade',
      tooltip: false,
    },
    {
      mark: 'line',
      key: 'price',
      label: t(msg`Price`),
      color: pair(1),
      y: (d) => d.price,
      axis: 'right',
      weight: 'strong',
      format: usd,
      extremes: true,
      colorBy: {
        value: (d) => d.score,
        domain: [0, 100],
        label: t(msg`Cycle score`),
        format: (v) => FORMAT.number(v, { digits: 0 }),
      },
      status: (_, d) => cycleVerdictOf(d.score, t),
    },
  ]
}

function PriceCycle(): ReactElement {
  const { t } = useLingui()
  // The dashboard's snapshot and its default metrics, so both pages read one price and one confidence.
  const history = shotState(useQuery(cbbiQuery), { empty: NO_SNAPSHOT })
  const [range] = useControl(gallery.field.window)
  const rows = useMemo(
    () =>
      history.data === undefined
        ? undefined
        : buildDays(history.data, { selected: DEFAULT_METRICS, diminishing: true }).filter(scored),
    [history.data],
  )
  const view =
    rows === undefined ? undefined : RangeNavigator.window(rows, (d) => d.t, range, SPANS)
  const last = rows?.at(-1)
  // The headline is today's close against a year ago, whatever window the plot shows.
  const yearAgo =
    last === undefined
      ? undefined
      : rows?.findLast((d) => d.t.getTime() <= last.t.getTime() - 365 * 86_400_000)
  const figure: ChartFigure | undefined =
    yearAgo === undefined || last === undefined
      ? undefined
      : {
          value: usd(last.price),
          delta: {
            value: percent(((last.price - yearAgo.price) / yearAgo.price) * 100),
            polarity: 'up-good',
            label: t`in a year`,
          },
          status: cycleVerdictOf(last.score, t),
        }
  const halvings = HALVINGS.map((h) => ({ at: h.at, label: t(h.label), note: t(h.note) }))
  return (
    <ChartCard
      phase={history}
      title={t`Is Bitcoin cheap or expensive right now?`}
      subtitle={t`price on a log scale, colored by its cycle score`}
      info={t`The score is the CBBI confidence, the mean of the dashboard's metrics: 0 is a cycle bottom, 100 a top. Pick a window, or drag the strip under the plot. Drag over the plot, or hold Shift and use the arrows, to read a stretch.`}
      figure={figure}
      menu={[
        {
          id: 'copy-headline',
          label: t`Copy the headline`,
          run: () => void navigator.clipboard?.writeText(last === undefined ? '' : usd(last.price)),
        },
        {
          id: 'dashboard',
          label: t`Open the dashboard`,
          href: navTarget(linkOptions({ to: '/kit/dashboard' })),
        },
      ]}
      height="tall"
      panes={[
        {
          chart: () =>
            rows === undefined || view === undefined ? null : (
              <CartesianChart
                label={t`Bitcoin price on a log scale with its cycle score`}
                data={view.data}
                x={{ value: (d) => d.t, domain: view.domain }}
                y={{ domain: [0, 100], title: t`Score` }}
                y2={{ scale: 'log', title: CURRENCY_USD, format: usd }}
                series={priceSeriesOf(t)}
                events={halvings}
                tooltip={{ change: 'start' }}
                height="fill"
                morph
                compare={{ zoom: gallery.field.window }}
                // Years of closes: the cursor of the training blocks below is no date of this chart.
                cursor="charts-price"
              />
            ),
        },
        {
          chart: () =>
            rows === undefined ? null : (
              <RangeNavigator
                label={t`Price history window`}
                data={rows}
                x={(d) => d.t}
                y={(d) => d.price}
                color={pair(1)}
                scale="log"
                window={gallery.field.window}
                spans={SPANS}
                height="fill"
              />
            ),
        },
      ]}
    />
  )
}
// #endregion

// #region linked-readout
function loadSeriesOf(t: Translate): Series<TrainingDay>[] {
  return [
    { mark: 'bar', key: 'load', label: t(msg`Load`), color: pair(2), y: (d) => d.load },
    {
      mark: 'line',
      key: 'loadMean',
      label: t(msg`7-day mean`),
      color: pair(3),
      y: (d) => d.loadMean,
      weight: 'strong',
    },
  ]
}

function rhrSeriesOf(t: Translate): Series<TrainingDay>[] {
  return [
    {
      mark: 'line',
      key: 'rhr',
      label: t(msg`Resting HR`),
      color: pair(4),
      y: (d) => d.rhr,
      weight: 'strong',
      format: (v) => `${FORMAT.number(v, { digits: 1 })} bpm`,
      compare: { label: t(msg`7-day mean`), y: (d) => d.rhrMean },
      status: (v) =>
        v >= RHR_BASELINE + 4
          ? { tone: 'warn', label: t(msg`Strained`) }
          : { tone: 'good', label: t(msg`Rested`) },
    },
  ]
}

function LinkedReadout(): ReactElement {
  const { t } = useLingui()
  const block = useFixture(['charts', 'training'], TRAINING)
  const rows = block.data
  return (
    <CardGrid min="regular">
      <ChartCard
        phase={block}
        title={t`How hard did I train?`}
        subtitle={t`daily load, 12 weeks`}
        chart={(box) =>
          rows === undefined ? null : (
            <CartesianChart
              label={t`Daily training load with its 7-day mean`}
              data={rows}
              x={{ value: (d) => d.t }}
              series={loadSeriesOf(t)}
              tooltip={{ follow: true }}
              height={box.height}
            />
          )
        }
      />
      <ChartCard
        phase={block}
        title={t`Did my resting heart rate follow?`}
        subtitle={t`beats per minute, the same days`}
        chart={(box) =>
          rows === undefined ? null : (
            <CartesianChart
              label={t`Resting heart rate against its baseline`}
              data={rows}
              x={{ value: (d) => d.t }}
              y={{ domain: { floor: 44, ceil: 56 } }}
              series={rhrSeriesOf(t)}
              refLines={[
                {
                  value: RHR_BASELINE,
                  axis: 'left',
                  color: RULE,
                  dashed: true,
                  label: t`Baseline`,
                },
              ]}
              tooltip={{ follow: true, change: 'previous' }}
              height={box.height}
            />
          )
        }
      />
    </CardGrid>
  )
}
// #endregion

// #region waterfall
function IncomeBridge(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const bridge = useFixture(['charts', 'income'], INCOME_BRIDGE)
  const items = bridge.data
  const q3 = items?.reduce((sum, d) => sum + d.amount, INCOME_Q2)
  const k = (v: number): string => `$${f.number(v / 1000, { digits: 2, useGrouping: false })}M`
  return (
    <ChartCard
      phase={bridge}
      title={t`Where did Q3's operating income come from?`}
      subtitle={t`thousands of USD, Q2 to Q3`}
      figure={
        q3 === undefined
          ? undefined
          : {
              value: k(q3),
              delta: {
                value: percent(((q3 - INCOME_Q2) / INCOME_Q2) * 100),
                polarity: 'up-good',
                label: t`vs Q2`,
              },
            }
      }
      chart={(box) =>
        items === undefined ? null : (
          <Waterfall
            label={t`Operating income bridge from Q2 to Q3`}
            data={items}
            step={(d) => t(d.name)}
            value={(d) => d.amount}
            ticks="all"
            start={{ label: QUARTER_Q2, value: INCOME_Q2 }}
            total="Q3"
            format={(v) => `${Math.round(v)}k`}
            height={box.height}
          />
        )
      }
    />
  )
}
// #endregion

// #region heatmap
function DeployFailures(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const grid = useFixture(['charts', 'deploys'], DEPLOYS)
  const cells = grid.data
  return (
    <ChartCard
      phase={grid}
      title={t`When do deploys fail?`}
      subtitle={t`failure rate by weekday and hour, last 90 days`}
      chart={(box) =>
        cells === undefined ? null : (
          <Heatmap<DeployCell>
            label={t`Deploy failure rate by weekday and hour`}
            data={cells}
            y={{ value: (d) => d.day, order: WEEKDAYS, format: (day) => weekdayName(f, day) }}
            x={{ value: (d) => d.hour, order: HOURS, ticks: ['00', '06', '12', '18'] }}
            value={(d) => d.rate}
            color={{ light: 'var(--basalt-bad)', dark: 'var(--basalt-bad)' }}
            format={(v) => f.percent(v / 100, { digits: 1 })}
            legend={{ label: t`Failure rate`, format: (v) => f.percent(v / 100, { digits: 0 }) }}
            tooltip={{
              valueLabel: t`Failure rate`,
              rows: (d) => [
                { label: t`Deploys`, value: String(d.deploys) },
                ...dayContext(f, t, d),
              ],
            }}
            height={box.height === 'fill' ? 'fill' : box.height}
          />
        )
      }
    />
  )
}
// #endregion

// #region weight
function weightSeriesOf(t: Translate): Series<WeighIn>[] {
  return [
    {
      mark: 'line',
      key: 'weight',
      label: t(msg`Weight`),
      color: pair(1),
      y: (d) => d.weight,
      weight: 'strong',
      gaps: 'connect',
      format: (v) => `${FORMAT.number(v, { digits: 1 })} kg`,
      compare: { label: t(msg`7-day mean`), y: (d) => d.mean },
      status: (v) => {
        if (v <= WEIGHT_TARGET + 0.5) return { tone: 'good', label: t(msg`At target`) }
        const left = FORMAT.number(v - WEIGHT_TARGET, { digits: 1 })
        return { tone: 'neutral', label: t(msg`${left} kg to go`) }
      },
      extremes: true,
    },
    {
      mark: 'line',
      key: 'mean',
      label: t(msg`7-day mean`),
      color: pair(1),
      y: (d) => d.mean,
      weight: 'quiet',
      dash: true,
      role: 'overlay',
      parent: 'weight',
      legend: false,
      tooltip: false,
    },
  ]
}

function WeightToTarget(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const log = useFixture(['charts', 'weight'], WEIGH_INS)
  const rows = log.data
  const [range] = useControl(gallery.widget.weight.range)
  // One weigh-in per day, so the last 30 rows are the last 30 days.
  const shown = range === '30d' ? rows?.slice(-30) : rows
  // The headline is the whole log's, whatever window the plot shows.
  const last = rows?.findLast((d) => d.weight !== null)?.weight
  const first = rows?.find((d) => d.weight !== null)?.weight
  return (
    <ChartCard
      phase={log}
      title={t`Am I on track for ${WEIGHT_TARGET} kg?`}
      subtitle={t`daily weigh-ins and the 7-day mean`}
      figure={
        last == null || first == null
          ? undefined
          : {
              value: `${f.number(last, { digits: 1 })} kg`,
              delta: {
                value: `${f.number(last - first, { digits: 1 })} kg`,
                polarity: 'up-bad',
                label: t`since the start`,
              },
            }
      }
      controls={filters([filter(gallery.widget.weight.range, t`Range`, { as: 'segmented' })])}
      chart={(box) =>
        shown === undefined ? null : (
          <CartesianChart
            label={t`Body weight against the target`}
            data={shown}
            x={{ value: (d) => d.t }}
            y={{ domain: { floor: 79, ceil: 85 } }}
            series={weightSeriesOf(t)}
            refLines={[{ value: WEIGHT_TARGET, color: RULE, dashed: true, label: t`Target` }]}
            events={[{ at: CUT_START, label: t`Cut` }]}
            tooltip={{ change: 'start' }}
            height={box.height}
            morph
          />
        )
      }
    />
  )
}
// #endregion

/**
 * The shipped chart kinds except `Treemap`, `Sankey`, `Waffle` and `Gauge`, and the canvas path
 * once: a long history on a log axis with a range navigator, two charts on one cursor, bars joined
 * to a list by series, a waterfall, a heat grid, a scatter, a state strip, a timeline of intervals,
 * a line on one focus with a table, small marks in stat tiles, and 5,000 dots on the canvas.
 */
function ChartsRoute(): ReactElement {
  return (
    <Page area="charts">
      <PriceCycle />
      <LinkedReadout />
      <BarsBySeries />
      <CardGrid min="regular">
        <IncomeBridge />
        <WeightToTarget />
      </CardGrid>
      <DeployFailures />
      <ModelScatter />
      <UptimeStrip />
      <IntervalTrackSection />
      <StripsSection />
      <FocusScopeSection />
      <SlotClock />
      <SmallMarks />
      <DenseRequests />
    </Page>
  )
}

export const Route = createFileRoute('/charts')({
  staticData: { title: label(msg`Charts`) },
  validateSearch: gallery.validateSearch,
  search: { middlewares: gallery.middlewares },
  component: ChartsRoute,
})
