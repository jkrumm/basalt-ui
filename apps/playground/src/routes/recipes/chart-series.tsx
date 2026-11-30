import { createFileRoute } from '@tanstack/react-router'
import { StatCard } from 'basalt-ui/cards'
import { Lines } from 'basalt-ui/charts'
import { CardGrid, Page, Section } from 'basalt-ui/page'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import type { ReactElement } from 'react'
import {
  CHARGE,
  CHEAP,
  FLOOR,
  FLOOR_ALERT,
  GRID,
  LEADS,
  NOW_HOUR,
  SLOS,
} from '../../demo/chart-series'
import type { FloorDay } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { FloorSpread } from '../../recipes/band'
import { ChargePlan } from '../../recipes/end-marker'
import { GridPrice } from '../../recipes/forecast-segment'
import { BudgetLollipop } from '../../recipes/lollipop'
import { BelowAlert } from '../../recipes/threshold-recolor'
import { LeadsTrend } from '../../recipes/trend-line'

type Collection = { id: string; name: string; days: readonly FloorDay[] }

/** A price's own extent with a tenth of its span each side: no zero baseline flattens it in a tile. */
const around = ([lo, hi]: readonly [number, number]): readonly [number, number] => [
  lo - (hi - lo) / 10,
  hi + (hi - lo) / 10,
]

/** Three collections, each a slice of the floor fixture: a 24 px cell chart per row. */
const COLLECTIONS: readonly Collection[] = [
  { id: 'lumen', name: 'Lumen Keys', days: FLOOR.slice(0, 30) },
  { id: 'harbor', name: 'Harbor Pass', days: FLOOR.slice(30, 60) },
  { id: 'cinder', name: 'Cinder Club', days: FLOOR.slice(60, 90) },
]

const c = col<Collection>()
const COLUMNS = [
  c.entity('name', { header: 'Collection', priority: 1 }),
  c.cell('floor', {
    header: 'Floor 30 d',
    value: (row) => row.days.at(-1)?.floor ?? null,
    text: (floor) => (floor === null ? '' : `${floor} ETH`),
    priority: 1,
    render: (_floor, row, env) => (
      <Lines<FloorDay>
        label={`${row.name}: floor price and spread, last 30 days`}
        data={row.days}
        x={{ value: (d) => d.at }}
        axes="none"
        y={{ domain: around }}
        height={Math.min(24, typeof env.box.height === 'number' ? env.box.height : 24)}
        series={[
          {
            mark: 'band',
            key: 'spread',
            label: 'Spread',
            color: REACH.measure,
            low: (d) => d.bid,
            high: (d) => d.floor,
          },
          { mark: 'line', key: 'floor', label: 'Floor', color: REACH.measure, y: (d) => d.floor },
        ]}
      />
    ),
  }),
]

/** The chart axes switch at tile and cell size: an x axis alone at 72 px, none at all in a 24 px cell. */
function Compact(): ReactElement {
  const table = useDataTable({
    id: 'recipes-chart-series',
    label: 'Collections',
    columns: COLUMNS,
    data: COLLECTIONS,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
  })
  const last = GRID.findLast((h) => h.price !== null)
  return (
    <Section title="At tile and cell size">
      <CardGrid min="narrow">
        <StatCard
          title="Grid price"
          subtitle="today"
          value={last?.price ?? null}
          unit="€/kWh"
          chart={(box) => (
            <Lines
              label="Grid price per hour today, measured and forecast"
              data={GRID}
              x={{
                value: (h) => h.hour,
                ticks: [0, 12, 24],
                format: (h) => String(h).padStart(2, '0'),
              }}
              axes="x"
              height={box.height}
              series={[
                {
                  mark: 'line',
                  key: 'price',
                  label: 'Price',
                  color: REACH.measure,
                  y: (h) => h.price,
                  curve: 'stepAfter',
                },
                {
                  mark: 'line',
                  key: 'forecast',
                  label: 'Forecast',
                  color: REACH.measure,
                  y: (h) => h.forecast,
                  curve: 'stepAfter',
                  dash: true,
                  weight: 'quiet',
                },
              ]}
            />
          )}
        />
        <StatCard
          title="Floor price"
          subtitle="90 days"
          value={FLOOR.at(-1)?.floor ?? null}
          unit="ETH"
          chart={(box) => (
            <Lines
              label="Floor price and spread over 90 days"
              data={FLOOR}
              x={{ value: (d) => d.at }}
              axes="none"
              y={{ domain: around }}
              height={box.height}
              series={[
                {
                  mark: 'band',
                  key: 'spread',
                  label: 'Spread',
                  color: REACH.measure,
                  low: (d) => d.bid,
                  high: (d) => d.floor,
                },
                {
                  mark: 'line',
                  key: 'floor',
                  label: 'Floor',
                  color: REACH.measure,
                  y: (d) => d.floor,
                },
              ]}
            />
          )}
        />
      </CardGrid>
      <DataTable table={table} />
    </Section>
  )
}

/** The chart-series recipes on one page: references 16, 17 and 20 rebuilt from public exports, and the axes switch. */
function ChartSeriesRoute(): ReactElement {
  return (
    <Page area="chart-series">
      <CardGrid min="regular">
        <LeadsTrend months={LEADS} colors={REACH} />
        <FloorSpread days={FLOOR} alert={FLOOR_ALERT} colors={REACH} />
        <BelowAlert prices={FLOOR} alert={FLOOR_ALERT} colors={REACH} />
        <BudgetLollipop objectives={SLOS} colors={REACH} />
        <GridPrice hours={GRID} now={NOW_HOUR} cheap={CHEAP} colors={REACH} />
        <ChargePlan steps={CHARGE} color={REACH.measure} />
      </CardGrid>
      <Compact />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/chart-series')({
  staticData: { title: 'Chart series' },
  component: ChartSeriesRoute,
})
