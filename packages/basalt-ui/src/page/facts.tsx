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
  | {
      /**
       * `figures` is a column of figures at a row's end: each label over its value, right-aligned, mono,
       * as wide as its figures and no wider. `inline` is one quiet line that wraps, each value running
       * on from its label.
       */
      layout: 'figures' | 'inline'
      columns?: never
    }
)

/** The classes of the list, its rows, labels and values, for the two layouts that are no grid. */
const FLOWS = {
  figures: {
    root: 'w-max shrink-0',
    list: 'm-0 flex gap-x-5 text-end',
    row: 'flex min-w-20 flex-col gap-0.5',
    term: 'text-xs text-muted-foreground',
    value: 'm-0 font-mono text-xs text-foreground tabular-nums',
  },
  inline: {
    root: 'min-w-0',
    list: 'm-0 flex min-w-0 flex-wrap gap-x-6 gap-y-1 text-sm',
    row: 'flex min-w-0 flex-wrap items-baseline gap-x-2',
    term: FACTS_TERM,
    value: 'm-0 min-w-0 [overflow-wrap:anywhere] font-medium text-foreground tabular-nums',
  },
} as const

/**
 * A labelled list of facts about one record: a `dl` of `{ label, value }` rows. The columns follow
 * the list's own width, never the viewport: two label-and-value columns from the `regular`
 * container tier, one below it, so the same list reads right in a 360 px aside and in a page column.
 * `layout="stacked"` puts each label above its value, in up to `columns` columns of the same list width.
 * `layout="figures"` sizes itself to its figures, right-aligned, for the end of a row, and
 * `layout="inline"` sets the facts as one wrapping line above a list.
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
 * <Facts layout="figures" rows={[{ label: 'Tokens in', value: '41k' }, { label: 'Tokens out', value: '9k' }]} />
 * <Facts layout="inline" rows={[{ label: 'Errands per day', value: '0.4' }]} />
 */
export function Facts({ rows, layout, columns = 3 }: FactsProps): ReactElement {
  // No `@container` on a `figures` list: containment would take its own width away.
  if (layout === 'figures' || layout === 'inline') {
    const flow = FLOWS[layout]
    return (
      <div data-slot="facts" className={flow.root}>
        <dl className={flow.list}>
          {rows.map((row) => (
            <div key={row.label} data-slot="facts-row" className={flow.row}>
              <dt className={flow.term}>{row.label}</dt>
              <dd className={flow.value}>{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    )
  }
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
