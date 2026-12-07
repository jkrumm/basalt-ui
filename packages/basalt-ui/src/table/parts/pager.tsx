/**
 * The table pager (docs/v3/concepts/data-table.md sections 6 and 8; I21): the page-size select with its
 * label, the range label, and previous, numbered pages and next. The current page size is always an
 * option, so a size a URL carried that the list does not know still shows; a range is never printed for
 * a page with no rows and "of N" never without an N. While the table loads, fails or holds no rows the
 * label is empty; "No rows on this page" is for a page past the end of a table that has rows. The range
 * label is hidden by CSS at the card tier, not removed. A cursor table gets one `Load more` instead of pages.
 */
import type { ReactElement } from 'react'
import { useFormat } from '../../core/format'
import { useMessages } from '../../core/messages/use-messages'
import { table } from '../../core/messages/table'
import { Button } from '../../ui/button'
import { NativeSelect } from '../../ui/native-select'
import type { DataTableInstance } from '../contract'
import { describeRange, pageCount } from '../core/state'
import { modelOf } from '../use-data-table'

const PAGE_SIZES = [10, 25, 50, 100] as const
const PAGE_SLOTS = 7

/** The sizes offered: the list plus the current one, ascending, so the current size is never absent. */
export function pageSizeOptions(current: number, sizes: readonly number[]): number[] {
  return [...new Set<number>([...sizes, current])].toSorted((a, b) => a - b)
}

/** One numbered slot: a page, or a gap standing for the pages it skips. */
export type PageSlot = number | 'gap'

/**
 * The numbered slots around `page`: the first and last page, the current page with its neighbours and a
 * gap wherever pages are skipped, at most seven slots. With no count the last page is unknown, so the
 * slots run to the page after the current one and no further.
 */
export function pageWindow(page: number, last: number | undefined): PageSlot[] {
  if (last === undefined) return headWindow(page + 1)
  if (last <= PAGE_SLOTS) return pageRange(1, last)
  if (page <= 4) return [...pageRange(1, 5), 'gap', last]
  if (page >= last - 3) return [1, 'gap', ...pageRange(last - 4, last)]
  return [1, 'gap', page - 1, page, page + 1, 'gap', last]
}

function headWindow(through: number): PageSlot[] {
  if (through <= PAGE_SLOTS) return pageRange(1, through)
  return [1, 'gap', ...pageRange(through - 4, through)]
}

function pageRange(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

function Chevron({ flip }: { flip?: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={flip ? 'size-4 rotate-180' : 'size-4'}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PageNumbers({
  current,
  last,
  hasNext,
  onPage,
}: {
  current: number
  last: number | undefined
  hasNext: boolean
  onPage: (page: number) => void
}): ReactElement {
  const t = useMessages(table)
  const format = useFormat()
  return (
    // The utility sits on an inner box: a class on the slot would outrank the sheet's narrow `display: none`.
    <div data-slot="table-pager-pages">
      <div className="flex items-center gap-1">
        {pageWindow(current, last).map((slot, i) => {
          if (slot === 'gap') {
            return (
              <span key={`gap-${i}`} aria-hidden="true">
                …
              </span>
            )
          }
          const selected = slot === current
          return (
            <Button
              key={slot}
              size="sm"
              variant={selected ? 'primary' : 'ghost'}
              aria-label={t('table.pageNumber', slot)}
              aria-current={selected ? 'page' : undefined}
              disabled={last === undefined && slot > current && !hasNext}
              onClick={() => onPage(slot)}
              // A one-digit page is narrower than the hit floor: the icon button's 24 px, and 44 px under a coarse pointer.
              className="min-w-6 justify-center pointer-coarse:mx-2.5 pointer-coarse:after:-inset-x-2.5"
            >
              {format.number(slot)}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The pager of a table. Pass the instance `useDataTable` returned; `DataTable` composes it when
 * `pager` is not `'none'`.
 *
 * @useWhen a bespoke layout draws the pager apart from the `DataTable` scroller
 * @neverWhen the full `DataTable` fits (it already renders the pager)
 * @instead DataTable
 *
 * @example
 * <TablePager table={t} />
 */
export function TablePager<T>({
  table: instance,
}: {
  table: DataTableInstance<T>
}): ReactElement | null {
  const model = modelOf(instance)
  const t = useMessages(table)
  const format = useFormat()
  const { request, setRequest } = model.state

  if (model.pager === 'none') return null
  if (model.pager === 'more' || model.cursor !== undefined) {
    if (model.cursor === undefined) return null
    const { hasNext, fetchNext } = model.cursor
    return (
      <nav
        aria-label={t('table.pager')}
        data-slot="table-pager"
        className="flex justify-center py-2"
      >
        <Button size="sm" disabled={!hasNext} onClick={fetchNext}>
          {t('table.loadMore')}
        </Button>
      </nav>
    )
  }

  const last = pageCount(model.count, request.pageSize)
  const sizes = model.pageSizes ?? PAGE_SIZES
  const inRange = last === undefined || request.page <= last
  const onPage = inRange && model.phase.tag !== 'loading' ? model.rows.length : 0
  const range = describeRange(request, model.count, onPage)
  // A range names rows the table holds: while it loads, fails or is empty there is none to name, and
  // "No rows on this page" is only true of a page past the end of a table that has rows.
  const settled = model.phase.tag === 'ready' || model.phase.tag === 'stale'
  const label =
    !settled || model.count === 0
      ? ''
      : onPage === 0
        ? t('table.rowRangeNone')
        : // `describeRange` names the key (state.ts holds the literal); the unknown form ignores the numbers
          (t as (key: string, ...args: number[]) => string)(
            range.key,
            range.from,
            range.to,
            range.total ?? 0,
          )

  const hasNext = last === undefined ? onPage >= request.pageSize : request.page < last

  return (
    <nav
      aria-label={t('table.pager')}
      data-slot="table-pager"
      className="flex items-center justify-between gap-3 py-2 text-sm text-muted-foreground"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span data-slot="table-pager-size-label" aria-hidden="true" className="shrink-0">
          {t('table.pageSize')}
        </span>
        <NativeSelect
          size="sm"
          className="w-auto shrink-0"
          aria-label={t('table.pageSize')}
          value={String(request.pageSize)}
          onChange={(event) => setRequest({ pageSize: Number(event.target.value) })}
          options={pageSizeOptions(request.pageSize, sizes).map((n) => ({
            value: String(n),
            label: format.number(n),
          }))}
        />
        <span data-slot="table-pager-range" className="min-w-0 truncate">
          {label}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          shape="icon"
          variant="ghost"
          aria-label={t('table.pagePrev')}
          disabled={request.page <= 1}
          onClick={() => setRequest({ page: request.page - 1 })}
        >
          <Chevron flip />
        </Button>
        <PageNumbers
          current={request.page}
          last={last}
          hasNext={hasNext}
          onPage={(page) => setRequest({ page })}
        />
        <Button
          shape="icon"
          variant="ghost"
          aria-label={t('table.pageNext')}
          disabled={!hasNext}
          onClick={() => setRequest({ page: request.page + 1 })}
        >
          <Chevron />
        </Button>
      </div>
    </nav>
  )
}
