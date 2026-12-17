// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import type { BoardProps, Move } from 'basalt-ui/cards'

export type Col = 'todo' | 'doing' | 'done'
export type Item = { id: string; title: string; age: string }
export type Cards = Record<Col, Item[]>

export const COLUMNS = [
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'todo', label: 'To do', tone: 'neutral' },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'doing', label: 'Doing', tone: 'info' },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'done', label: 'Done', tone: 'good' },
] as const satisfies BoardProps<Col, Item>['columns']

export type Quadrant = 'now' | 'plan' | 'hand' | 'drop'
export const QUADRANTS = [
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'now', label: 'Do now' },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'plan', label: 'Plan' },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'hand', label: 'Hand off' },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { id: 'drop', label: 'Let go' },
] as const satisfies BoardProps<Quadrant, Item>['columns']

// A stand-in server: a move takes a little while and then holds.
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
export const issuesApi = {
  async move(_move: Move<Col>): Promise<void> {
    await wait(300)
  },
}
export const boardKey = ['issues', 'board'] as const

// The recipe sits below the stand-in server it reads: a binding is declared before the closure that reads it.
// #region recipe:board
import { useMutation } from '@tanstack/react-query'
import { applyMove, Board, KanbanCard } from 'basalt-ui/cards'
import { optimistic } from 'basalt-ui/data'
import { drag } from 'basalt-ui/ui/sortable-list'
import { VirtualList } from 'basalt-ui/ui/virtual-list'

export function IssueBoard({ cards }: { cards: Cards }) {
  const move = useMutation({
    mutationFn: (m: Move<Col>) => issuesApi.move(m),
    ...optimistic<Move<Col>, Cards>({
      key: boardKey,
      targets: [{ queryKey: boardKey, apply: applyMove }],
    }),
  })
  return (
    <Board
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      label="Issues"
      columns={COLUMNS}
      items={cards}
      drag={drag}
      virtual={{ list: VirtualList, cardHeight: 116 }} // the tallest card in px: rows are never measured
      onMove={(m) => move.mutate(m)}
      card={(issue, m) => <KanbanCard {...issue} move={m} />}
    />
  )
}

// Four columns as a two by two grid: the first two on top, the axes named by the app.
const AXES = { across: ['Urgent', 'Later'], down: ['Important', 'Minor'] } as const
export function PriorityMatrix(props: Pick<BoardProps<Quadrant, Item>, 'items' | 'onMove'>) {
  return (
    <Board
      {...props}
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      label="Priorities"
      layout="matrix"
      axes={AXES}
      columns={QUADRANTS}
      drag={drag}
      card={(issue, m) => <KanbanCard {...issue} move={m} />}
    />
  )
}
// #endregion
