/**
 * Compile-time proof of the cards contract, checked by `tsc --noEmit` (docs/v3/concepts/
 * charts-cards-kanban.md section 8). Every `@ts-expect-error` is one "never": remove the line and
 * the file stops compiling. The valid card at the top proves the guards fail for the stated reason
 * and not because the props are wrong everywhere.
 */
import type { ReactElement } from 'react'
import { Board } from './board'
import { KanbanCard } from './kanban-card'
import { groupTokens } from '../tokens'
import { StatCard } from './stat-card'
import { StatCell } from './stat-cell'

export const valid: ReactElement = (
  <StatCard
    title="Shipped"
    value={388}
    delta={{ value: '+12%', polarity: 'up-good' }}
    status={{ tone: 'good', label: 'On track' }}
    footer={[
      { label: 'Open', value: 12 },
      { label: 'Merged', value: 4 },
    ]}
    href="https://example.com/flow"
  />
)

export const conditionalFact: ReactElement = (
  <StatCard title="Shipped" value={1} footer={[null, { label: 'Merged', value: 4 }]} />
)

export const noTone: ReactElement = (
  // @ts-expect-error a card takes no hue: a verdict is `status`
  <StatCard title="Shipped" value={1} tone="good" />
)

export const noColor: ReactElement = (
  // @ts-expect-error a card takes no color
  <StatCard title="Shipped" value={1} color="red" />
)

const app = groupTokens('app', { sessions: { light: '#2871c7', dark: '#5190f7' } })

export const cardSeries: ReactElement = (
  <StatCard title="Sessions" value={1} series={app.sessions} />
)
export const cellSeries: ReactElement = (
  <StatCell title="Sessions" value={1} series={app.sessions} />
)

export const seriesLiteral: ReactElement = (
  // @ts-expect-error a series is a `groupTokens` ref, never a raw color
  <StatCard title="Sessions" value={1} series="#2871c7" />
)

export const seriesFill: ReactElement = (
  // @ts-expect-error a chart fill has no ink: a series is a `groupTokens` ref
  <StatCell title="Sessions" value={1} series="var(--basalt-chart-1)" />
)

export const seriesPair: ReactElement = (
  // @ts-expect-error the `{ light, dark }` pair is the chart's; a figure takes the ref
  <StatCard title="Sessions" value={1} series={{ light: '#2871c7', dark: '#5190f7' }} />
)

export const noClassName: ReactElement = (
  // @ts-expect-error a composite takes no styling channel
  <StatCard title="Shipped" value={1} className="p-8" />
)

export const noStyle: ReactElement = (
  // @ts-expect-error a composite takes no styling channel
  <StatCard title="Shipped" value={1} style={{ color: 'red' }} />
)

const a = { label: 'A', value: 1 }

export const thirdFact: ReactElement = (
  // @ts-expect-error the footer holds at most two facts
  <StatCard title="Shipped" value={1} footer={[a, a, a]} />
)

export const factNode: ReactElement = (
  // @ts-expect-error a fact value is data, never a node
  <StatCard title="Shipped" value={1} footer={[{ label: 'A', value: <b>1</b> }]} />
)

export const missingPolarity: ReactElement = (
  // @ts-expect-error a delta without a polarity cannot say whether it is good
  <StatCard title="Shipped" value={1} delta={{ value: '+12%' }} />
)

export const statusWithoutWord: ReactElement = (
  // @ts-expect-error a verdict carries a word, never a color alone
  <StatCard title="Shipped" value={1} status={{ tone: 'good' }} />
)

export const linkAndButton: ReactElement = (
  // @ts-expect-error a card is a link or a button, never both
  <StatCard title="Shipped" value={1} href="https://example.com/flow" onClick={() => undefined} />
)

export const oneItemMenu: ReactElement = (
  <StatCard
    title="Shipped"
    value={1}
    // @ts-expect-error a menu has at least two actions; one is a plain button
    menu={[{ id: 'open', label: 'Open', href: 'https://example.com/flow' }]}
  />
)

type Issue = { id: string; title: string }
const columns = [{ id: 'open', label: 'Open' }] as const
const items: Record<'open', readonly Issue[]> = { open: [] }

export const readOnlyBoard: ReactElement = (
  <Board
    label="Issues"
    columns={columns}
    items={items}
    move="static"
    card={(issue, move) => <KanbanCard {...issue} move={move} />}
  />
)

export const movingBoard: ReactElement = (
  <Board
    label="Issues"
    columns={columns}
    items={items}
    onMove={(move) => move.to}
    card={(issue, move) => <KanbanCard {...issue} move={move} />}
  />
)

const lanes = [{ id: 'core', label: 'Core' }] as const

export const boardWithRows: ReactElement = (
  <Board
    label="Issues"
    columns={columns}
    items={items}
    rows={lanes}
    rowOf={() => 'core'}
    onMove={(move) => move.to}
    card={(issue, move) => <KanbanCard {...issue} move={move} />}
  />
)

export const rowsWithoutRowOf: ReactElement = (
  // @ts-expect-error rows need rowOf, which says which row a card sits in
  <Board
    label="Issues"
    columns={columns}
    items={items}
    rows={lanes}
    move="static"
    card={(issue: Issue) => <KanbanCard {...issue} move="static" />}
  />
)

export const rowOfWithoutRows: ReactElement = (
  // @ts-expect-error rowOf without rows names no row
  <Board
    label="Issues"
    columns={columns}
    items={items}
    rowOf={() => 'core'}
    move="static"
    card={(issue: Issue) => <KanbanCard {...issue} move="static" />}
  />
)

export const staticWithMove: ReactElement = (
  // @ts-expect-error a read-only board moves nothing, so it takes no onMove
  <Board
    label="Issues"
    columns={columns}
    items={items}
    move="static"
    onMove={() => undefined}
    card={(issue) => <KanbanCard {...issue} move="static" />}
  />
)

export const boardWithoutPath: ReactElement = (
  // @ts-expect-error a board that moves cards needs onMove
  <Board
    label="Issues"
    columns={columns}
    items={items}
    card={(issue: Issue) => <div key={issue.id} />}
  />
)

const quadrants = [
  { id: 'now', label: 'Do now' },
  { id: 'plan', label: 'Plan' },
  { id: 'hand', label: 'Hand off' },
  { id: 'drop', label: 'Let go' },
] as const
const three = [quadrants[0], quadrants[1], quadrants[2]] as const
type Quadrant = (typeof quadrants)[number]['id']
const sorted: Record<Quadrant, readonly Issue[]> = { now: [], plan: [], hand: [], drop: [] }
const axes = {
  across: ['Urgent', 'Not urgent'],
  down: ['Important', 'Not important'],
} as const
const quadrantCard = (issue: Issue): ReactElement => <KanbanCard {...issue} move="static" />

export const matrixBoard: ReactElement = (
  <Board
    label="Issues"
    layout="matrix"
    axes={axes}
    columns={quadrants}
    items={sorted}
    move="static"
    card={quadrantCard}
  />
)

export const matrixOfThree: ReactElement = (
  // @ts-expect-error a matrix has exactly four columns
  <Board
    label="Issues"
    layout="matrix"
    axes={axes}
    columns={three}
    items={sorted}
    move="static"
    card={quadrantCard}
  />
)

export const matrixWithRows: ReactElement = (
  // @ts-expect-error a matrix has no swimlanes
  <Board
    label="Issues"
    layout="matrix"
    axes={axes}
    columns={quadrants}
    items={sorted}
    rows={lanes}
    rowOf={() => 'core'}
    move="static"
    card={quadrantCard}
  />
)

export const axesWithoutMatrix: ReactElement = (
  // @ts-expect-error axes name the tracks of a matrix, which columns have not
  <Board
    label="Issues"
    axes={axes}
    columns={quadrants}
    items={sorted}
    move="static"
    card={quadrantCard}
  />
)

export const matrixWithoutAxes: ReactElement = (
  // @ts-expect-error a matrix needs both axes named
  <Board
    label="Issues"
    layout="matrix"
    columns={quadrants}
    items={sorted}
    move="static"
    card={quadrantCard}
  />
)
