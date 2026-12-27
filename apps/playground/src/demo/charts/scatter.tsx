import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { ChartCard, Scatter, lineY } from 'basalt-ui/charts'
import type { ScatterMark, ScatterSeries } from 'basalt-ui/charts'
import type { ReactElement } from 'react'
import tokens from '../../basalt.tokens'
import { ATLAS, NOVA } from '../untranslated'

/** One run of a model at one effort: what a task cost, the share it solved, and where the price is from. */
type Run = {
  model: string
  line: 'atlas' | 'nova'
  effort: string
  cost: number
  solved: number
  /** No list price: the cost is read from the token count. */
  estimated?: boolean
}

const RUNS: readonly Run[] = [
  { model: 'Atlas 2', line: 'atlas', effort: 'low', cost: 0.12, solved: 38 },
  { model: 'Atlas 2', line: 'atlas', effort: 'medium', cost: 0.3, solved: 52 },
  { model: 'Atlas 2', line: 'atlas', effort: 'high', cost: 0.85, solved: 61 },
  { model: 'Atlas 1', line: 'atlas', effort: 'high', cost: 0.7, solved: 44 },
  { model: 'Nova Code', line: 'nova', effort: 'low', cost: 0.2, solved: 47 },
  { model: 'Nova Code', line: 'nova', effort: 'medium', cost: 0.55, solved: 58 },
  { model: 'Nova Code', line: 'nova', effort: 'high', cost: 1.6, solved: 72 },
  { model: 'Nova Mini', line: 'nova', effort: 'low', cost: 0.09, solved: 29, estimated: true },
]

/** The runs a newer model replaced: drawn faint. */
const REPLACED = new Set(['Atlas 1'])

const SERIES: readonly ScatterSeries[] = [
  { key: 'atlas', label: ATLAS, color: tokens.series.demo.sessions },
  { key: 'nova', label: NOVA, color: tokens.series.demo.signups },
]

/** The runs no cheaper run solves more than, cheapest first. */
const FRONTIER = RUNS.filter((r) =>
  RUNS.every((o) => o === r || o.cost > r.cost || o.solved < r.solved),
).toSorted((a, b) => a.cost - b.cost)

const LADDERS = ['Atlas 2', 'Nova Code'].map((model) => RUNS.filter((r) => r.model === model))

/**
 * Model runs on two measures: a replaced model dimmed, an estimated price as a ring, and the
 * effort ladders and the Pareto frontier as marks the legend toggles.
 */
export function ModelScatter(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const price = (v: number): string =>
    f.number(v, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
  const percent = (v: number): string => f.percent(v / 100, { digits: 0 })
  const marks: readonly ScatterMark<Run>[] = [
    {
      key: 'ladders',
      label: t`Effort ladders`,
      draw: (_, ink) =>
        LADDERS.map((runs, i) =>
          lineY(runs, { id: `ladder-${i}`, x: (r) => r.cost, y: (r) => r.solved, stroke: ink }),
        ),
    },
    {
      key: 'frontier',
      label: t`Pareto frontier`,
      swatch: 'dashed',
      draw: (_, ink) => [
        lineY(FRONTIER, {
          id: 'frontier',
          x: (r) => r.cost,
          y: (r) => r.solved,
          stroke: ink,
          strokeDasharray: '4 3',
        }),
      ],
    },
  ]
  return (
    <ChartCard
      title={t`Worth its price?`}
      subtitle={t`a ring: estimated price`}
      height="tall"
      chart={(box) => (
        <Scatter
          label={t`Tasks solved against cost per task`}
          data={RUNS}
          x={{ value: (r) => r.cost, scale: 'log', format: price, title: t`Cost per task` }}
          y={{ value: (r) => r.solved, format: percent, title: t`Solved` }}
          name={(r) => `${r.model} ${r.effort}`}
          labelled={(r) => r.effort === 'high' || r.estimated === true}
          series={SERIES}
          seriesOf={(r) => r.line}
          opacity={(r) => (REPLACED.has(r.model) ? 0.3 : 1)}
          hollow={(r) => r.estimated === true}
          required={(r) => r.estimated === true}
          labelTone={(r) =>
            REPLACED.has(r.model) ? 'muted' : r.effort === 'high' ? 'strong' : undefined
          }
          marks={marks}
          height={box.height}
        />
      )}
    />
  )
}
