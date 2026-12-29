import { Children, isValidElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

/**
 * The columns a cell takes from 840 px (52.5rem) of the grid's own width. Tailwind reads literals,
 * so the twelve are written out.
 */
const SPAN = [
  '@min-[52.5rem]/section-grid:col-span-1',
  '@min-[52.5rem]/section-grid:col-span-2',
  '@min-[52.5rem]/section-grid:col-span-3',
  '@min-[52.5rem]/section-grid:col-span-4',
  '@min-[52.5rem]/section-grid:col-span-5',
  '@min-[52.5rem]/section-grid:col-span-6',
  '@min-[52.5rem]/section-grid:col-span-7',
  '@min-[52.5rem]/section-grid:col-span-8',
  '@min-[52.5rem]/section-grid:col-span-9',
  '@min-[52.5rem]/section-grid:col-span-10',
  '@min-[52.5rem]/section-grid:col-span-11',
  '@min-[52.5rem]/section-grid:col-span-12',
]

/** From 600 px (37.5rem) to 840 px a cell of a pair takes half; below, every cell is the whole row. */
const HALF = '@min-[37.5rem]/section-grid:col-span-6'

/**
 * A cell is a container, so its content keys on the cell's width, and it stretches one child to the
 * row's height. A `Section` puts its body under a heading: the body grows too, so the cards of one
 * row end on one line.
 */
const CELL =
  '@container col-span-12 grid min-w-0 grid-cols-[minmax(0,1fr)] [&>[data-slot=section]>:last-child]:grow'

export type SectionGridItemProps = {
  /**
   * How many of the twelve columns the cell takes from 840 px of the grid's width, `1` to `12`.
   * A number outside that range is held to it.
   *
   * @default 12
   */
  span?: number
  /**
   * Where the cell stands: lower comes first, and equal numbers keep the written sequence.
   *
   * @default 0
   */
  order?: number
  /** The cell's content: a card or a `Section`. Alone in a cell, it fills the row's height. */
  children: ReactNode
}

export type SectionGridProps = {
  /** The cells: one `SectionGridItem` each. Any other child takes a whole row. */
  children: ReactNode
}

type Cell = { key: string | number; span: number; order: number; content: ReactNode }

function cellOf(child: ReactNode, index: number): Cell {
  if (!isValidElement<SectionGridItemProps>(child)) {
    return { key: index, span: 12, order: 0, content: child }
  }
  const item = child.type === SectionGridItem ? child.props : undefined
  const span = Math.round(item?.span ?? 12)
  return {
    key: child.key ?? index,
    span: Number.isNaN(span) ? 12 : Math.min(12, Math.max(1, span)),
    order: item?.order ?? 0,
    content: item === undefined ? child : item.children,
  }
}

/**
 * Which cells stand two to a row in the middle width: a span of six or less pairs with the next one
 * of its kind, and one with no partner takes the whole row, so none strands a half-empty row.
 */
function halves(cells: readonly Cell[]): boolean[] {
  const half = cells.map(() => false)
  for (let i = 0; i + 1 < cells.length; i++) {
    if (cells[i]!.span <= 6 && cells[i + 1]!.span <= 6) {
      half[i] = true
      half[i + 1] = true
      i++
    }
  }
  return half
}

/**
 * A twelve-column grid laid out from plain data: each `SectionGridItem` carries a `span` and an
 * `order`. It keys on its own width, never on the viewport: from 840 px a cell takes its span,
 * under 840 px it takes half the row or all of it (a span of six or less pairs with its neighbour),
 * under 600 px the grid is one column. The cells of a row share a height and one gap separates them
 * all. The cells are sorted before they render, so reading and focus follow what is seen. It
 * renders on a server and measures nothing.
 *
 * @useWhen the sections of a page have a written sequence and width, above all one that is data (a saved layout, a config, a manifest)
 * @neverWhen the cards are of one kind and the column count should follow the space (use `CardGrid`), or the reader moves cards between columns (use `Board`)
 * @instead CardGrid, Board
 *
 * @example
 * <SectionGrid>
 *   {layout.map(({ id, span, order }) => (
 *     <SectionGridItem key={id} span={span} order={order}>
 *       {sections[id]}
 *     </SectionGridItem>
 *   ))}
 * </SectionGrid>
 */
export function SectionGrid({ children }: SectionGridProps): ReactElement {
  const cells = Children.toArray(children)
    .map(cellOf)
    .toSorted((a, b) => a.order - b.order)
  const half = halves(cells)
  return (
    <div className="@container/section-grid min-w-0">
      <div
        data-slot="section-grid"
        className="grid min-w-0 grid-cols-12 gap-(--basalt-page-split-gap,--spacing(3))"
      >
        {cells.map((cell, index) => (
          <div
            key={cell.key}
            data-slot="section-grid-item"
            className={cn(CELL, half[index] && HALF, SPAN[cell.span - 1])}
          >
            {cell.content}
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * One cell of a `SectionGrid`: its content, its width in twelfths and its place. The grid reads
 * these from its direct children, so wrap the content, not the item.
 *
 * @useWhen a cell of a `SectionGrid`
 * @neverWhen outside a `SectionGrid`, or wrapped in a component of your own: the grid would not see its span
 * @instead SectionGrid
 *
 * @example
 * <SectionGridItem span={8} order={1}>
 *   <ChartCard title="Latency" chart={...} />
 * </SectionGridItem>
 */
export function SectionGridItem({ children }: SectionGridItemProps): ReactElement {
  return <>{children}</>
}
