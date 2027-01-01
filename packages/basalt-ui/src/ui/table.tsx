import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

/**
 * The `Table` cva table: the row height every part reads. `md` follows the density row height
 * (`--basalt-row-h`); `sm` is a fixed 28 px row for a table that sits in a card and carries many
 * rows. A coarse pointer takes the density floor in both, so a row stays a touch target.
 *
 * `variant` is what the rules say: `reading` draws a hairline under each row, for a table a reader
 * scans down and summarises; `grid` adds a rule between every two cells, sets every figure
 * tabular and takes the compact row, for working data a reader compares across and down.
 *
 * @example
 * tableVariants({ size: 'sm' }) // class string for a non-`Table` element
 */
export const tableVariants = cva(
  'w-full caption-bottom border-separate border-spacing-0 text-sm text-foreground [--basalt-table-row-h:var(--basalt-row-h)]',
  {
    variants: {
      size: {
        md: '',
        sm: '[--basalt-table-row-h:1.75rem]',
      },
      variant: {
        reading: '',
        grid: 'tabular-nums [--basalt-table-row-h:1.75rem] [&_:is(th,td)]:border-e [&_:is(th,td)]:border-border [&_:is(th,td):last-child]:border-e-0',
      },
    },
    defaultVariants: { size: 'md', variant: 'reading' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const tableParts = [
  'table',
  'table-header',
  'table-body',
  'table-row',
  'table-head',
  'table-cell',
  'table-caption',
  'static-table',
] as const

type PartProps<E extends 'table' | 'thead' | 'tbody' | 'tr' | 'th' | 'td' | 'caption'> = Omit<
  ComponentProps<E>,
  'className'
> & {
  /** Layout only (`w-1/3`, `text-right`, `whitespace-nowrap`). */
  className?: string
}

export type TableProps = PartProps<'table'> & VariantProps<typeof tableVariants>

/**
 * A plain, static table: hairline rows, a sticky head and a row height from `size`. It renders the
 * native `<table>` and works with no provider; wrap it in a scroll container to scroll it, and the
 * head sticks inside that container (or to the page when there is none).
 *
 * @useWhen the rows are static and need no sort, filter, paging or selection: a short list, a spec sheet, a receipt
 * @neverWhen the table sorts, filters, pages or selects (use `DataTable` over `useDataTable`)
 * @instead DataTable, useDataTable
 *
 * @example
 * <Table size="sm">
 *   <TableHeader><TableRow><TableHead>Order</TableHead></TableRow></TableHeader>
 *   <TableBody><TableRow><TableCell>#4821</TableCell></TableRow></TableBody>
 * </Table>
 */
export function Table({ size, variant, className, ...props }: TableProps): ReactElement {
  return (
    <table
      {...props}
      data-slot="table"
      data-variant={variant ?? undefined}
      className={cn(tableVariants({ size, variant }), className)}
    />
  )
}

/**
 * The head group. Its cells stick to the top edge of the scroll container and repeat on every
 * printed page.
 *
 * @example
 * <TableHeader><TableRow><TableHead>Status</TableHead></TableRow></TableHeader>
 */
export function TableHeader({ className, ...props }: PartProps<'thead'>): ReactElement {
  return (
    <thead
      {...props}
      data-slot="table-header"
      className={cn(
        '[&_th]:sticky [&_th]:top-0 [&_th]:z-sticky [&_th]:bg-(--basalt-surface) print:[&_th]:static',
        className,
      )}
    />
  )
}

/**
 * The body group. The last row drops its hairline so the surface edge closes the table.
 *
 * @example
 * <TableBody><TableRow><TableCell>#4821</TableCell></TableRow></TableBody>
 */
export function TableBody({ className, ...props }: PartProps<'tbody'>): ReactElement {
  return (
    <tbody
      {...props}
      data-slot="table-body"
      className={cn('[&_tr:last-child>*]:border-b-0', className)}
    />
  )
}

/**
 * A row at the table's row height, with a hover surface on a body row.
 *
 * @example
 * <TableRow><TableCell>#4821</TableCell><TableCell numeric>1,204.00</TableCell></TableRow>
 */
export function TableRow({ className, ...props }: PartProps<'tr'>): ReactElement {
  return (
    <tr
      {...props}
      data-slot="table-row"
      className={cn(
        'h-(--basalt-table-row-h) print:break-inside-avoid [tbody>&]:hover:bg-accent',
        className,
      )}
    />
  )
}

export type TableColumnProps = {
  /** A numeric column: right-aligned, tabular numerals. Set it on the head and on every cell. */
  numeric?: boolean
}

/**
 * A column heading: sentence-case, muted, on the surface hairline.
 *
 * @example
 * <TableHead numeric>Amount</TableHead>
 */
export function TableHead({
  numeric = false,
  className,
  ...props
}: PartProps<'th'> & TableColumnProps): ReactElement {
  return (
    <th
      {...props}
      data-slot="table-head"
      className={cn(
        'border-b border-border px-3 text-xs font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4',
        numeric ? 'text-right tabular-nums' : 'text-left',
        className,
      )}
    />
  )
}

/**
 * A data cell on a row hairline. `numeric` right-aligns and sets tabular numerals, the one place
 * the UI ladder uses them besides axis ticks.
 *
 * @example
 * <TableCell numeric>1,204.00</TableCell>
 */
export function TableCell({
  numeric = false,
  className,
  ...props
}: PartProps<'td'> & TableColumnProps): ReactElement {
  return (
    <td
      {...props}
      data-slot="table-cell"
      className={cn(
        'border-b border-border px-3 whitespace-nowrap first:pl-4 last:pr-4',
        numeric && 'text-right tabular-nums',
        className,
      )}
    />
  )
}

/**
 * The table's caption, below the rows: the unit, the range or the source.
 *
 * @example
 * <TableCaption>Amounts in EUR. Updated hourly.</TableCaption>
 */
export function TableCaption({ className, ...props }: PartProps<'caption'>): ReactElement {
  return (
    <caption
      {...props}
      data-slot="table-caption"
      className={cn('px-4 py-2 text-left text-xs text-muted-foreground', className)}
    />
  )
}

export type StaticTableProps = Omit<TableProps, 'children'> & {
  /** The column headings, one per column. Leave it out for a table with no head row. */
  head?: readonly ReactNode[]
  /** The body: one array of cells per row, in the order shown. */
  rows: readonly (readonly ReactNode[])[]
  /** Indexes of the columns that hold figures: right-aligned, tabular numerals, head and cells alike. */
  numericColumns?: readonly number[]
  /** The unit, the range or the source, below the rows. */
  caption?: ReactNode
  /**
   * The column the caller ordered the rows by, and which way: its head carries `aria-sort`. The
   * table says the order and never makes it, so pass `rows` already sorted.
   */
  sort?: { column: number; direction: 'ascending' | 'descending' }
}

/**
 * A static table from data: the head and the rows come in as arrays, so content an author or an
 * API supplies (a table block in a CMS page, a table inside `Prose`) renders with the look of
 * `Table` and no sorting, paging or header menu. It sits in its own box and scrolls sideways
 * there, so a wide table never widens the page. Rows keep the order given.
 *
 * @useWhen the rows are an author's content passed as data (a table block from an API, a spec sheet, a comparison inside long-form text) and the reader neither sorts nor filters
 * @neverWhen the reader sorts, filters, pages or selects (use `DataTable` over `useDataTable`), or the cells are hand-laid nodes (compose `Table` and its parts)
 * @instead DataTable, Table
 *
 * @example
 * <StaticTable
 *   head={['Plan', 'Seats']}
 *   rows={[['Team', '10'], ['Business', '50']]}
 *   numericColumns={[1]}
 *   caption="Seats per plan."
 * />
 */
export function StaticTable({
  head,
  rows,
  numericColumns = [],
  caption,
  sort,
  size,
  variant,
  ...props
}: StaticTableProps): ReactElement {
  const numeric = (column: number): boolean => numericColumns.includes(column)
  return (
    <div
      data-slot="static-table"
      className="overflow-x-auto in-[.basalt-prose]:mt-(--basalt-rhythm-2)"
    >
      <Table {...props} size={size} variant={variant} className={cn('m-0', props.className)}>
        {caption !== undefined && <TableCaption>{caption}</TableCaption>}
        {head !== undefined && (
          <TableHeader>
            <TableRow>
              {head.map((label, column) => (
                <TableHead
                  key={column}
                  numeric={numeric(column)}
                  aria-sort={sort?.column === column ? sort.direction : undefined}
                >
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
        )}
        <TableBody>
          {rows.map((cells, row) => (
            <TableRow key={row}>
              {cells.map((cell, column) => (
                <TableCell key={column} numeric={numeric(column)}>
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
