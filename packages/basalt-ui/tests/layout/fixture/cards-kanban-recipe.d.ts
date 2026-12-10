/**
 * The playground's board recipe, as the `cards-kanban` fixture sees it. The layout test bundles the
 * fixture with a resolver that maps `@recipe/<name>` to `apps/playground/src/recipes/<name>.tsx`:
 * the package's `tsc` has `rootDir` at the package, so a relative import of the playground would
 * fail it. Only the names the fixture reads are declared. Both mount `Board` with the shipped
 * `drag` engine.
 */
declare module '@recipe/board-demo' {
  import type { ReactElement } from 'react'
  type Col = 'todo' | 'doing' | 'done'
  type Cards = Record<Col, { id: string; title: string; age: string }[]>
  export function seedCards(counts: Record<Col, number>): Cards
  export function BoardDemo(props: { initial: Cards; active?: Col }): ReactElement
}

declare module '@recipe/board' {
  import type { ReactElement } from 'react'
  export type Quadrant = 'now' | 'plan' | 'hand' | 'drop'
  export type Item = { id: string; title: string; age: string }
  export function PriorityMatrix(props: {
    items: Record<Quadrant, Item[]>
    onMove(move: { id: string; from: Quadrant; to: Quadrant; index: number }): void
  }): ReactElement
}
