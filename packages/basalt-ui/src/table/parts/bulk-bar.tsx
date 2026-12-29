/**
 * `BulkBar` (docs/v3/concepts/data-table.md section 3, I22): the bar of bulk actions over the
 * ticked rows. It exists only while a row is ticked, so an idle table carries no empty bar. Over a
 * table it reads the selection the table owns: the count, the first footed column's total over the
 * ticked rows, the declared `selection.bulk` actions and, when `selectAll` is on, the offer to widen
 * a fully ticked page to every matching row. Over any other list (a mailbox, a grid of cards) it takes
 * the count and the actions as data.
 *
 * A `TableToolbar` of the table takes the bar into its own row (`ToolbarBulkBar`), so the table
 * draws none above its scroller and does not move when a row is ticked.
 */
import { useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { table } from '../../core/messages/table'
import { actionEnabled, actionReason } from '../../core/action'
import { REASON_BUTTON, ReasonTip } from '../../core/reason-tip'
import { readLabel } from '../../core/label'
import { useLocale } from '../../core/use-locale'
import type { Action } from '../../core/action'
import { ActionRunScope, useActionRun } from '../../core/action-run'
import { LabelText } from '../../core/label-text'
import { AppLink } from '../../core/link'
import { Button } from '../../ui/button'
import type { DataTableInstance } from '../contract'
import type { CellEnv } from '../core/kinds-spec'
import { footerValue } from './footer-model'
import { modelOf } from '../use-data-table'
import type { TableModel } from '../use-data-table'

/** A bulk bar over a list that is not a table: the list owns its selection and hands over its size. */
export type ListBulkBarProps = {
  /** How many items are selected; the bar renders nothing at 0. */
  count: number
  /** What the selection can do, in the bar's order; `destructive` draws the danger tone. */
  actions: readonly Action[]
  /** Empties the selection. */
  onClear: () => void
}

export type BulkBarProps<T> = { table: DataTableInstance<T> } | ListBulkBarProps

const isTable = <T,>(props: BulkBarProps<T>): props is { table: DataTableInstance<T> } =>
  'table' in props

/**
 * The mounted `TableToolbar`s per table id. A toolbar with a bulk bar to show draws it in its row, so
 * `DataTable` draws none of its own. Memory only, like the view panel's door.
 */
type ToolbarSlot = { mounted: number; listeners: Set<() => void> }
const toolbars = new Map<string, ToolbarSlot>()

function slotOf(tableId: string): ToolbarSlot {
  const known = toolbars.get(tableId)
  if (known !== undefined) return known
  const made: ToolbarSlot = { mounted: 0, listeners: new Set() }
  toolbars.set(tableId, made)
  return made
}

/** Marks a `TableToolbar` as mounted for the table while the caller is; readers re-render on a change. */
export function useToolbarSlot(tableId: string): void {
  useIsomorphicLayoutEffect(() => {
    const slot = slotOf(tableId)
    slot.mounted += 1
    for (const listener of slot.listeners) listener()
    return () => {
      slot.mounted -= 1
      for (const listener of slot.listeners) listener()
    }
  }, [tableId])
}

/** Whether a `TableToolbar` is mounted for the table. */
function useToolbarMounted(tableId: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const slot = slotOf(tableId)
      slot.listeners.add(notify)
      return () => slot.listeners.delete(notify)
    },
    () => slotOf(tableId).mounted > 0,
    () => false,
  )
}

/** Whether the table's bulk bar has something to show: a selection with a count and bulk actions. */
export function isBulkShown<T>(model: TableModel<T>): boolean {
  return model.selection !== undefined && model.bulk !== undefined && model.selection.count > 0
}

/**
 * The bulk bar of a table, or of any list that keeps its own selection. Renders nothing while
 * nothing is selected. `DataTable` composes the table form above the scroller, unless a `TableToolbar`
 * of the table is mounted, which draws it. The list form is a floating bar for the list to place at
 * its foot: it wraps its actions rather than clip them, so it fits the narrowest list it sits in.
 *
 * @useWhen a bespoke layout places a table's bulk bar itself, or a list that is not a table (a mailbox, a card grid) acts on a selection
 * @neverWhen the full `DataTable` fits (it already renders the bar)
 * @instead DataTable
 *
 * @example
 * <BulkBar table={t} />
 * <BulkBar count={ids.length} onClear={clear} actions={[{ id: 'archive', label: 'Archive', icon: Archive, run: archive }]} />
 */
export function BulkBar<T>(props: BulkBarProps<T>): ReactElement | null {
  if (isTable(props)) return <TableBulkBar table={props.table} />
  return (
    <ActionRunScope>
      <ListBulkBar {...props} />
    </ActionRunScope>
  )
}

/** One bulk action's button; with a reason it is grey, its reason in its tip. */
function BulkAction<R>({
  action,
  record,
  size,
  variant,
}: {
  action: Action<R>
  record: R
  size?: 'sm'
  variant?: 'danger' | 'ghost'
}): ReactElement {
  const run = useActionRun()
  const locale = useLocale()
  const reason = actionReason(action, record)
  const Icon = action.icon
  const content = (
    <>
      {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
      <LabelText label={action.label} />
    </>
  )
  const axes = { ...(size !== undefined && { size }), ...(variant !== undefined && { variant }) }
  if (reason !== undefined)
    return (
      <ReasonTip title={readLabel(action.label, locale)} reason={reason}>
        {(describe) => (
          <Button {...axes} {...REASON_BUTTON} {...describe}>
            {content}
          </Button>
        )}
      </ReasonTip>
    )
  const disabled = !actionEnabled(action, record)
  return action.href !== undefined ? (
    <Button {...axes} disabled={disabled} render={<AppLink href={action.href} />}>
      {content}
    </Button>
  ) : (
    <Button {...axes} disabled={disabled} onClick={() => run(action, record)}>
      {content}
    </Button>
  )
}

function ListBulkBar({ count, actions, onClear }: ListBulkBarProps): ReactElement | null {
  const t = useMessages(table, common)
  if (count === 0) return null
  return (
    <div
      data-slot="table-bulk"
      data-floating=""
      role="toolbar"
      aria-label={t('table.bulk')}
      className="flex max-w-full min-w-0 flex-wrap items-center gap-1 rounded-card border border-border bg-popover p-1.5 text-popover-foreground shadow-overlay"
    >
      <output className="px-2 text-sm font-medium tabular-nums">
        {t('common.selectedCount', count)}
      </output>
      {actions.map((action) => (
        <BulkAction
          key={action.id}
          action={action}
          record={undefined}
          size="sm"
          variant={action.destructive === true ? 'danger' : 'ghost'}
        />
      ))}
      <Button size="sm" variant="ghost" onClick={onClear}>
        {t('table.bulkClear')}
      </Button>
    </div>
  )
}

/**
 * The first visible column that has a footer, reduced over the ticked rows and drawn in its kind:
 * `Amount (EUR): €40.00`. Nothing when no such column is visible or the rows hold no value to reduce.
 */
function selectionTotal<T>(model: TableModel<T>, rows: readonly T[]): ReactElement | null {
  const spec = model.specs.find(
    (candidate, index) =>
      candidate.footer !== undefined && model.plan.columns[index]?.visible === true,
  )
  if (spec?.footer === undefined) return null
  const value = footerValue(spec, { kind: 'client', rows })
  if (value === null) return null
  const env: CellEnv = { format: model.format, now: model.now, box: { height: 24, phase: 'ready' } }
  // Drawn here rather than through the footer's parts, so the toolbar's island carries no head or footer.
  const shown =
    value.kind === 'text'
      ? value.value
      : spec.footer.fn === 'count'
        ? env.format.number(value.value)
        : spec.footer.draw(value.value, env)
  return (
    <span className="text-muted-foreground tabular-nums">
      {spec.header === '' ? spec.id : spec.header}: {shown}
    </span>
  )
}

/** A table's bulk bar above its scroller; nothing while a `TableToolbar` of the table draws it. */
function TableBulkBar<T>({
  table: instance,
}: {
  table: DataTableInstance<T>
}): ReactElement | null {
  const toolbar = useToolbarMounted(modelOf(instance).id)
  if (toolbar) return null
  return <BulkRow table={instance} className="flex min-w-0 flex-nowrap items-center gap-2 pb-2" />
}

/** The table's bulk bar in its `TableToolbar`'s row: the row's own height, no padding. */
export function ToolbarBulkBar<T>({
  table: instance,
}: {
  table: DataTableInstance<T>
}): ReactElement | null {
  return (
    <BulkRow table={instance} className="flex min-h-ctl min-w-0 flex-nowrap items-center gap-2" />
  )
}

function BulkRow<T>(props: { table: DataTableInstance<T>; className: string }): ReactElement {
  // The scope stays mounted while the selection clears, so a pending question outlives it.
  return (
    <ActionRunScope>
      <BulkRowBody {...props} />
    </ActionRunScope>
  )
}

function BulkRowBody<T>({
  table: instance,
  className,
}: {
  table: DataTableInstance<T>
  className: string
}): ReactElement | null {
  const model = modelOf(instance)
  const t = useMessages(table, common)
  const { selection, bulk } = model
  if (selection === undefined || bulk === undefined || selection.count === 0) return null

  const target = { rows: selection.rows(bulk.data), selection: selection.selection }
  const allMatching = selection.selection.kind === 'all-matching'
  // A total of the ticked rows the table holds is shown only when it holds every one of them.
  const sum = target.rows.length === selection.count ? selectionTotal(model, target.rows) : null
  const pageIds = model.rows.map((row) => row.id)
  const pageTicked = pageIds.length > 0 && pageIds.every((id) => selection.isSelected(id))
  const total = model.count
  // Offer the widening only from a fully ticked page of a table that holds more rows than that.
  const canWiden =
    bulk.selectAll && !allMatching && pageTicked && total !== undefined && total > selection.count

  return (
    <div data-slot="table-bulk" role="toolbar" aria-label={t('table.bulk')} className={className}>
      <output className="text-sm font-medium">
        {allMatching
          ? t('table.allMatching', selection.count)
          : t('common.selectedCount', selection.count)}
      </output>
      {sum}
      {canWiden && (
        <Button variant="ghost" onClick={() => selection.selectAllMatching(total)}>
          {t('table.selectAllMatching', total)}
        </Button>
      )}
      {bulk.actions.map((action) => (
        <BulkAction key={action.id} action={action} record={target} />
      ))}
      <Button variant="ghost" onClick={selection.clear}>
        {t('table.bulkClear')}
      </Button>
    </div>
  )
}
