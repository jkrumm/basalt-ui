import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { createFormat } from '../core/format'
import type { CalendarDate } from '../core/format'
import { DEFAULT_LOCALE } from '../format/locale'
import { formatDay, isoDay } from './dates'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table'

/** One column of a content-site table: plain data, so it can cross an island boundary. */
export type SiteColumn = {
  /** The key in each row. */
  key: string
  /** The header text. */
  label: string
  /** How a value reads: `text` (default), `number` (grouped, right-aligned) or `date` (an ISO date or time). */
  kind?: 'text' | 'number' | 'date'
  /** The column names the row: its cells are row headers a screen reader reads with each value. Static table only. */
  rowHeader?: boolean
  /** The column holds sentences: its cells wrap instead of staying on one line. Static table only. */
  wrap?: boolean
}

/** A row: a record of strings and numbers, so Astro can serialise it into an island. */
export type SiteRow = Readonly<Record<string, string | number>>

/** A cell of the static table that links its value or names where it was read, as plain data. */
export type SiteCell = {
  /** What the cell says, read by the column's kind. */
  value: string | number
  /** Makes the value a link. */
  href?: string
  /** The line under the value: where it was read, and when. */
  source?: {
    href: string
    /** The link's text. */
    label: string
    /** The day it was read (`YYYY-MM-DD`). */
    date?: string
    /** The words before the day ("Read on"). */
    dateLabel?: string
  }
}

/** A row of the static table: a `SiteRow` whose values may also be linked or sourced cells. */
type SiteDataRow = Readonly<Record<string, string | number | SiteCell>>

const LINK = 'focus-ring rounded-chip underline underline-offset-2'

// A sideways cue with no script. The covers are the canvas and stay at the content's edges (`local`), so a
// shadow (`scroll`, at the box's edges) shows only while the table runs past that side of the box.
const SCROLL_CUE = [
  '[background-image:linear-gradient(var(--basalt-canvas),var(--basalt-canvas)),linear-gradient(var(--basalt-canvas),var(--basalt-canvas)),linear-gradient(to_right,color-mix(in_srgb,var(--basalt-ink)_18%,transparent),transparent),linear-gradient(to_left,color-mix(in_srgb,var(--basalt-ink)_18%,transparent),transparent)]',
  '[background-position:left_center,right_center,left_center,right_center]',
  '[background-size:2.5rem_100%,2.5rem_100%,0.75rem_100%,0.75rem_100%]',
  '[background-repeat:no-repeat]',
  '[background-attachment:local,local,scroll,scroll]',
].join(' ')

export type SiteDataTableProps = {
  /** The table's name; drawn as its caption. */
  label: string
  columns: readonly SiteColumn[]
  rows: readonly SiteDataRow[]
  /** The locale numbers and dates read in. Default `en`. */
  locale?: string
  className?: string
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * A table of plain data as static HTML: the markup of `Table`, numbers and dates through the shared
 * format, rows in the order given. A column with `rowHeader` names each row, one with `wrap` holds
 * sentences, and a cell may be a `SiteCell`: `{ value, href?, source?: { href, label, date?, dateLabel? } }`.
 * The picture of the `DataTable` MDX tag before (or instead of) its island, which takes plain values only.
 *
 * @useWhen an article shows a table of data a reader scans and needs no sorting or paging
 * @neverWhen the reader sorts, filters or pages the rows (render the island of the same rows)
 * @instead DataTable
 *
 * @example
 * <SiteDataTable label="Releases" columns={[{ key: 'v', label: 'Version', rowHeader: true }, { key: 'kb', label: 'Size', kind: 'number' }]} rows={[{ v: '3.0', kb: { value: 71, source: { href: '/size', label: 'Size report', date: '2026-07-06' } } }]} />
 */
export function SiteDataTable({
  label,
  columns,
  rows,
  locale = DEFAULT_LOCALE,
  className,
}: SiteDataTableProps): ReactElement {
  const format = createFormat({ locale })
  const cell = (column: SiteColumn, value: string | number | undefined): string => {
    if (value === undefined) return '—'
    if (column.kind === 'number' && typeof value === 'number') return format.number(value)
    if (column.kind === 'date') {
      return typeof value === 'string' && CALENDAR_DATE.test(value)
        ? format.date(value as CalendarDate, 'short')
        : format.date(new Date(value), 'short')
    }
    return String(value)
  }
  const content = (column: SiteColumn, entry: SiteDataRow[string] | undefined): ReactNode => {
    if (typeof entry !== 'object') return cell(column, entry)
    const { href, source } = entry
    const value = cell(column, entry.value)
    return (
      <>
        {href === undefined ? (
          value
        ) : (
          <a href={href} className={LINK}>
            {value}
          </a>
        )}
        {source !== undefined && (
          <span className="block text-xs font-normal text-muted-foreground">
            {source.date !== undefined && (
              <>
                {source.dateLabel !== undefined && `${source.dateLabel} `}
                <time dateTime={isoDay(source.date)}>{formatDay(source.date, locale)}</time>
                {' · '}
              </>
            )}
            <a href={source.href} className={LINK}>
              {source.label}
            </a>
          </span>
        )}
      </>
    )
  }
  // A cell of more than one line puts every cell of the table on its first line.
  const tall =
    columns.some((column) => column.wrap === true) ||
    rows.some((row) =>
      columns.some((column) => {
        const entry = row[column.key]
        return typeof entry === 'object' && entry.source !== undefined
      }),
    )
  const layout = (column: SiteColumn): string =>
    cn(tall && 'py-2 align-top', column.wrap === true && 'min-w-48 whitespace-normal')
  return (
    <div
      data-slot="data-table"
      className={cn(
        'overflow-x-auto in-[.basalt-prose]:mt-(--basalt-rhythm-2)',
        SCROLL_CUE,
        className,
      )}
    >
      <Table>
        <TableCaption>{label}</TableCaption>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.key} numeric={column.kind === 'number'}>
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={index}>
              {columns.map((column) => {
                const props = {
                  numeric: column.kind === 'number',
                  children: content(column, row[column.key]),
                }
                return column.rowHeader === true ? (
                  <TableHead
                    key={column.key}
                    scope="row"
                    className={cn('text-sm text-foreground', layout(column))}
                    {...props}
                  />
                ) : (
                  <TableCell key={column.key} className={layout(column)} {...props} />
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
