/**
 * The group row of a declared grouping (docs/v3/concepts/data-table.md section 3, Grouping): one
 * row per value, in the same columns as the data rows. The first column holds the disclosure (the
 * value as its column draws it, and the row count) and the `summary` box slot; with selection on,
 * the tick column holds a checkbox over every matching row of the group (all pages); a column with a
 * `footer` holds the same reduce over the group's rows. In the reading look a cell with a summary
 * spans the empty columns after it, and text too long for that wraps. In a virtual window the row
 * stays one line at the table's row height, so the window keeps one row size; in the card tier the row is the section header above its
 * cards, and a value too long to share its line with the reduces wraps and sends them to the next. The collapsed set lives in `display.collapsed`, so it survives a reload and a saved view.
 */
/* oxlint-disable jsx-a11y/prefer-tag-over-role -- explicit roles keep the table a table under CSS projection (concept section 6, Roselli) */
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { useMessages } from '../../core/messages/use-messages'
import { table } from '../../core/messages/table'
import { Pressable } from '../../ui/button'
import { Checkbox } from '../../ui/checkbox'
import { TableCell, TableRow } from '../../ui/table'
import { Absent, cellAttributes } from '../core/kinds-cells'
import { isDaySpec } from '../core/kinds-spec'
import type { CellEnv, KindSpec } from '../core/kinds-spec'
import type { CalendarDate, Format } from '../../core/format'
import type { TableModel } from '../use-data-table'
import { drawAggregate, useAggregateLabel } from './footer'
import { footerValue } from './footer-model'
import type { BodyItem } from './group-row-model'
import { alignProps, pinEdge, pinStyle, tierAttributes, visibleColumns } from './head'
import { RowNumberCell } from './row-number'
import { triState } from './tri-state-header'

export type GroupItem<T> = Extract<BodyItem<T>, { type: 'group' }>

/** A declared head's value in words while none of its rows are loaded: a day prints as a date. */
export function headText<T>(spec: KindSpec<T> | undefined, value: string, format: Format): string {
  return spec !== undefined && isDaySpec(spec) && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? format.date(value as CalendarDate)
    : value
}

function Chevron({ open }: { open: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn('size-4 shrink-0 transition-transform', open && 'rotate-90')}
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

/**
 * One group row of a grouped table.
 *
 * @useWhen the body draws a `group: { by }` table (the body does this; apps declare `group`)
 * @neverWhen grouping a server table (it needs every row: group on the server instead)
 *
 * @example
 * <GroupRow model={model} item={item} env={env} />
 */
export function GroupRow<T>({
  model,
  item,
  env,
  rowIndex,
}: {
  model: TableModel<T>
  item: GroupItem<T>
  env: CellEnv
  /** `aria-rowindex` in a virtual window, where the mounted rows are not all the rows. */
  rowIndex?: number
}): ReactElement {
  const t = useMessages(table)
  const aggregateLabel = useAggregateLabel()
  const group = model.group
  const quiet = model.variant === 'reading'
  const columns = visibleColumns(model.specs, model.plan.columns)
  const offset = model.lead.cols + 1
  // Count, reduce and summary read every matching row of the group, not only this page.
  const { members, declared } = item
  const first = members[0]
  const count = declared?.count ?? members.length
  // A head without all its rows has no reduce, summary or tick: each would read a part as the whole.
  const whole = members.length >= count
  const { selection } = model
  const ids = selection === undefined ? [] : members.map((row) => model.getRowId(row))
  const ticked = triState(ids.filter((id) => selection?.isSelected(id)).length, ids.length)
  // An own cell groups under its words (a day cell under its day), and its render may read row facts the
  // group does not share, so its heading is the group's value; a kind draws its own render.
  const ownWords = group?.spec.kind === 'cell'
  const drawn =
    declared?.label !== undefined ? (
      declared.label
    ) : item.value === '' ? (
      <Absent />
    ) : first === undefined ? (
      headText(group?.spec, item.value, env.format)
    ) : ownWords ? (
      item.value
    ) : (
      ((group?.spec.heading ?? group?.spec.render)?.(first, env) ?? item.value)
    )

  // The summary takes the empty cells after the first: up to a reduce, or a column a tier may hide
  // (a span over a hidden column would add one). The grid look pins its first column, so it spans none.
  let span = 1
  if (group?.summary !== undefined && model.variant !== 'grid') {
    for (const { spec, planned } of columns.slice(1)) {
      const hideable = planned.priority === 3 || (model.phone === 'columns' && !planned.phoneKeep)
      if (hideable || model.aggregateOf(spec.id) !== undefined) break
      span += 1
    }
  }
  const windowed = rowIndex !== undefined

  return (
    <TableRow
      role="row"
      data-group=""
      data-collapsed={item.collapsed ? '' : undefined}
      {...(rowIndex !== undefined && { 'aria-rowindex': rowIndex })}
      data-quiet={quiet ? '' : undefined}
      // The grid look tints the band, through `--basalt-table-row-wash` the opaque pinned cell's too, so it runs the
      // whole row; the reading look draws a quiet label and count with no tint and no rule but the row's own.
      {...(!quiet && {
        className:
          'bg-muted/40 [--basalt-table-row-wash:color-mix(in_oklab,var(--color-muted)_40%,transparent)]',
      })}
    >
      {selection !== undefined && (
        <TableCell role="cell" aria-colindex={1} data-kind="tick">
          <span data-slot="table-select" className="flex items-center">
            <Checkbox
              aria-label={t('table.selectGroup', declared?.label ?? item.value)}
              disabled={!whole}
              checked={ticked === 'all'}
              indeterminate={ticked === 'some'}
              onCheckedChange={() => selection.togglePage(ids)}
            />
          </span>
        </TableCell>
      )}
      <RowNumberCell model={model} />
      {columns.map(({ spec, planned }, index) => {
        if (index > 0 && index < span) return null
        const spans = index === 0 && span > 1
        const { numeric, className } = alignProps(spec)
        const fn = whole ? model.aggregateOf(spec.id) : undefined
        return (
          <TableCell
            key={spec.id}
            role="cell"
            aria-colindex={index + offset}
            {...cellAttributes(spec)}
            {...tierAttributes(planned, model.detailListed)}
            // a cell that draws nothing is off the phone card, so its grid gap leaves no blank band under the label
            {...(index > 0 && fn === undefined && { 'data-card': 'hidden' })}
            {...pinEdge(planned)}
            style={pinStyle(planned)}
            // a spanning cell is not pinned: a sticky cell that wide would cover a sideways scroll
            {...(spans && { colSpan: span, 'data-pin': undefined, 'data-pin-edge': undefined })}
            numeric={numeric}
            className={cn(className, 'font-medium', quiet && 'text-muted-foreground')}
          >
            {index === 0 ? (
              <span
                data-slot="table-group"
                className="flex min-w-0 items-center gap-2 whitespace-nowrap"
              >
                <Pressable
                  aria-expanded={!item.collapsed}
                  className="inline-flex min-h-6 min-w-0 items-center gap-1"
                  onClick={() => model.toggleGroup(item.value)}
                >
                  <Chevron open={!item.collapsed} />
                  <span data-slot="table-group-label" className="min-w-0 truncate">
                    {drawn}
                  </span>
                  <span
                    data-slot="table-group-count"
                    className="shrink-0 font-normal text-muted-foreground"
                  >
                    {t('table.groupRows', count)}
                  </span>
                </Pressable>
                {group?.summary !== undefined && whole && (
                  <span
                    data-slot="table-group-summary"
                    className={cn(
                      'flex min-w-0 flex-1 items-center',
                      !windowed && 'whitespace-normal',
                    )}
                  >
                    {group.summary(members, { height: env.box.height, phase: env.box.phase })}
                  </span>
                )}
              </span>
            ) : fn === undefined ? null : (
              // The reduce names itself, as the footer's does: a bare figure in a group row reads as a value.
              <span
                data-slot="table-group-reduce"
                className="inline-flex min-w-0 items-baseline gap-1.5"
              >
                <span className="text-xs font-normal text-muted-foreground">
                  {aggregateLabel(fn)}
                </span>
                <span className="min-w-0 truncate">
                  {drawAggregate(
                    spec,
                    footerValue(spec, { kind: 'client', rows: members }, fn),
                    env,
                    fn,
                  )}
                </span>
              </span>
            )}
          </TableCell>
        )
      })}
    </TableRow>
  )
}
