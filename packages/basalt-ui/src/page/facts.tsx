import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

/** One entry of `Facts`: the label and its value. */
export type FactRow = {
  label: string
  value: ReactNode
}

/** The list's grid, shared with `PropertyList` so an editable row looks like a fact. Internal: not in the barrel. */
export const FACTS_GRID =
  'm-0 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm @regular:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]'
export const FACTS_TERM = 'text-muted-foreground'
export const FACTS_VALUE = 'm-0 min-w-0 [overflow-wrap:anywhere] text-foreground'

const STACKED = {
  2: '@narrow:grid-cols-2',
  3: '@narrow:grid-cols-2 @regular:grid-cols-3',
  4: '@narrow:grid-cols-2 @regular:grid-cols-3 @wide:grid-cols-4',
} as const

export type FactsProps = {
  /** One row per entry, in order; labels are unique within one list. */
  rows: readonly FactRow[]
} & (
  | {
      /**
       * `beside` puts each label beside its value, `stacked` above it.
       *
       * @default 'beside'
       */
      layout?: 'beside'
      columns?: never
    }
  | {
      layout: 'stacked'
      /**
       * The most columns a stacked list takes; a narrower list takes fewer.
       *
       * @default 3
       */
      columns?: 2 | 3 | 4
    }
)

/**
 * A labelled list of facts about one record: a `dl` of `{ label, value }` rows. The columns follow
 * the list's own width, never the viewport: two label-and-value columns from the `regular`
 * container tier, one below it, so the same list reads right in a 360 px aside and in a page column.
 * `layout="stacked"` puts each label above its value, in up to `columns` columns of the same list width.
 *
 * @useWhen the properties of one record are listed as label and value, such as the body of an inspector in a `PageAside`
 * @neverWhen the values are numbers to compare at a glance (use `StatGroup`) or the rows are records of their own (use `DataTable`)
 * @instead PropertyList
 *
 * @example
 * <Facts
 *   rows={[
 *     { label: 'Version', value: deploy.version },
 *     { label: 'Duration', value: `${deploy.durationS} s` },
 *   ]}
 * />
 */
export function Facts({ rows, layout, columns = 3 }: FactsProps): ReactElement {
  const stacked = layout === 'stacked'
  return (
    <div data-slot="facts" className="@container min-w-0">
      <dl
        className={
          stacked
            ? cn('m-0 grid min-w-0 grid-cols-1 gap-x-6 gap-y-3 text-sm', STACKED[columns])
            : FACTS_GRID
        }
      >
        {rows.map((row) => (
          <div
            key={row.label}
            data-slot="facts-row"
            className={stacked ? 'flex min-w-0 flex-col gap-0.5' : 'contents'}
          >
            <dt className={cn(FACTS_TERM, stacked && 'text-xs')}>{row.label}</dt>
            <dd className={FACTS_VALUE}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
