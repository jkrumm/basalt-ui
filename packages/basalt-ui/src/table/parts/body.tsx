/**
 * The table body (docs/v3/concepts/data-table.md sections 3 and 6): one native `<tbody>` in every
 * phase. Ready and stale draw the rows through the kinds; loading, offline, error and empty draw their arm
 * from `phases.tsx` inside the same body, so the table never swaps its markup. A row activates
 * through `onRowActivate` XOR `detail` (never both, by type), a tick or a row action never does
 * (I2), and a throw in a cell lands in the error arm instead of the page.
 */
/* oxlint-disable jsx-a11y/prefer-tag-over-role -- explicit roles keep the table a table under CSS projection (concept section 6, Roselli) */
import { useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { useChangeHover } from '../../core/change-hover'
import { changeRowProps } from '../../core/change-row'
import { enterOf } from '../../core/enter'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { table } from '../../core/messages/table'
import { PhaseBoundary } from '../../core/phase-boundary'
import { stopAtPopup } from '../../core/popup-events'
import { toneColor } from '../../core/phase'
import type { DetailHost } from '../../core/ports'
import { Button } from '../../ui/button'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '../../ui/context-menu'
import { Menu, MenuContent, MenuSeparator, MenuTrigger } from '../../ui/menu'
import { TableBody, TableCell, TableRow } from '../../ui/table'
import { actionMenuItems } from '../../core/action-menu-items'
import { useRowTag } from './live-row-actions'
import { useRowMenu } from './row-menu'
import type { Action } from '../../core/action'
import type { DataTableInstance } from '../contract'
import { cellAttributes, isAbsent, tintTone } from '../core/kinds-cells'
import { shownText } from '../core/kinds-spec'
import type { CellEnv, KindSpec } from '../core/kinds-spec'
import type { PlannedColumn } from '../core/plan'
import { modelOf } from '../use-data-table'
import type { ModelRow, TableModel } from '../use-data-table'
import {
  alignProps,
  pinEdge,
  pinStyle,
  tierAttributes,
  useActionsLabel,
  visibleColumns,
} from './head'
import { RowNumberCell } from './row-number'
import { GroupRow } from './group-row'
import type { BodyItem } from './group-row-model'
import { useDetailHost } from './detail-sheet'
import { EmptyRow, ErrorRow, LoadingRows, OfflineRow } from './phases'
import { useRowFocusLeave, useRowFocusProps } from './row-focus'
import { TOUCH_ROW } from './touch-rows'
import { SelectCell } from './select-cell'
import { TickCell } from './tick-column'
import type { TreeInfo } from './tree-row-model'

/** The height a `spark` draws in; the table owns the box at every phase. */
const BOX_HEIGHT = 24

/**
 * The `data-density` of a view's row height, on the body and on `DataTable`'s scroller: it rebinds the
 * density row (`--basalt-row-h`), so the body rows (a bespoke layout's `DataTableBody` too) and a
 * `maxRows` height take that step while `table.css` holds the head and the foot at the app's row and
 * control height; nothing when the app's density holds.
 */
export function bodyDensity<T>(model: TableModel<T>): { 'data-density'?: string } {
  return model.rowHeight === undefined ? {} : { 'data-density': model.rowHeight }
}

/** The menu rows of a row's actions: the "..." button and the right-click menu draw the same ones. */
function actionItems<T>(row: T, actions: readonly Action<T>[]): ReactNode {
  return actionMenuItems(actions, row, { chords: true })
}

function RowActions<T>({
  row,
  actions,
  tabbable,
  name,
}: {
  row: T
  actions: readonly Action<T>[]
  tabbable: boolean
  name: string
}): ReactElement {
  const fallback = useActionsLabel()
  const t = useMessages(common)
  const label = name ? t('common.actionsFor', name) : fallback
  return (
    // React bubbles the menu's clicks through this wrapper to the row, so a click on a menu item
    // must stop here or it activates the row too (I2); a followed router link still closes the menu.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- stops propagation only; the controls inside carry the interaction
    <span data-slot="table-actions" onClick={stopAtPopup}>
      <Menu>
        <MenuTrigger
          render={
            <Button
              size="sm"
              shape="icon"
              variant="ghost"
              aria-label={label}
              tabIndex={tabbable ? undefined : -1}
              className="pointer-coarse:after:-inset-x-2.5"
            />
          }
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
            <circle cx="3" cy="8" r="1.4" />
            <circle cx="8" cy="8" r="1.4" />
            <circle cx="13" cy="8" r="1.4" />
          </svg>
        </MenuTrigger>
        <MenuContent align="end">{actionItems(row, actions)}</MenuContent>
      </Menu>
    </span>
  )
}

/**
 * The `table-expand` door: where a tier hides a column and `onRowActivate` takes the tap, this opens
 * the sheet derived from the row. The tier CSS shows it only while a column is hidden.
 */
function ExpandButton({
  onOpen,
  tabbable,
}: {
  onOpen: () => void
  tabbable: boolean
}): ReactElement {
  const label = useMessages(table)('table.details')
  return (
    <span data-slot="table-expand">
      <Button
        shape="icon"
        variant="ghost"
        aria-label={label}
        tabIndex={tabbable ? undefined : -1}
        onClick={(event) => {
          event.stopPropagation()
          onOpen()
        }}
      >
        <svg
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="m5 6 3 3 3-3" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Button>
    </span>
  )
}

/**
 * The disclosure of a nested row: the indent of its level, then a chevron that opens or closes the
 * rows below it, or the chevron's room on a row with none, so every title starts on its level's line.
 * The row's own keys (Right, Left) do the same, so the chevron is a pointer target, not a tab stop.
 */
function TreeLead({ tree, onToggle }: { tree: TreeInfo; onToggle: () => void }): ReactElement {
  const label = useMessages(table)('table.rowsBelow')
  return (
    <span data-slot="table-tree-lead" className="flex shrink-0 items-center">
      {tree.parent ? (
        <Button
          shape="icon"
          size="sm"
          variant="ghost"
          aria-label={label}
          aria-expanded={tree.open}
          // A search or filter holds every path open: the chevron waits until it clears.
          disabled={tree.pinned}
          tabIndex={-1}
          onClick={(event) => {
            event.stopPropagation()
            onToggle()
          }}
        >
          <svg
            viewBox="0 0 16 16"
            className={tree.open ? 'size-4 rotate-90' : 'size-4'}
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path d="M6 4l4 4-4 4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Button>
      ) : (
        <span data-slot="table-tree-spacer" aria-hidden="true" className="size-7 shrink-0" />
      )}
    </span>
  )
}

function content<T>(
  spec: KindSpec<T>,
  row: T,
  env: CellEnv,
  tabbable: boolean,
  grid: boolean,
  name: string,
): ReactNode {
  // The row menu stays a tab stop on every row of a reading table, as before the grid look; a grid
  // reaches it through its cell.
  if (spec.kind === 'actions')
    return <RowActions row={row} actions={spec.actions ?? []} tabbable={!grid} name={name} />
  if (spec.kind === 'select' && spec.edit !== undefined) {
    const value = spec.value(row)
    return (
      <SelectCell
        row={row}
        value={value === null || value === undefined ? '' : String(value)}
        edit={spec.edit}
        tabbable={tabbable}
      />
    )
  }
  // A walked strip is a control: it follows the roving stop as the cell editor does.
  return spec.render?.(row, spec.kind === 'spark' ? { ...env, tabbable } : env) ?? null
}

/**
 * The column name a phone card prints before a value: every value but the title (the identity
 * column) and the row actions is labelled by its header, a headerless column by its id. The unit
 * rides on the figure (`data-figure-unit`), so the header's `(EUR)` is dropped.
 */
function labelOf<T>(planned: PlannedColumn, spec: KindSpec<T>): string {
  if (planned.identity || spec.kind === 'actions') return ''
  if (spec.header === '') return spec.id
  return spec.unit === undefined ? spec.header : spec.header.replace(` (${spec.unit})`, '')
}

/** What a body cell receives besides the row; one value per render of the body. */
export function cellEnvOf<T>(model: TableModel<T>): CellEnv {
  return {
    format: model.format,
    now: model.now,
    zone: model.zone,
    box: { height: BOX_HEIGHT, phase: model.phase.tag === 'stale' ? 'stale' : 'ready' },
  }
}

/**
 * One data row: the tick, then a cell per visible column. The plain body and the virtual window
 * both draw rows through it, so a row is the same markup in either.
 */
export function DataRow<T>({
  model,
  row,
  env,
  rowIndex,
  tree,
}: {
  model: TableModel<T>
  row: ModelRow<T>
  env: CellEnv
  /** `aria-rowindex` in a virtual window, where the mounted rows are not all the rows. */
  rowIndex?: number
  /** The row's place among nested rows. */
  tree?: TreeInfo | undefined
}): ReactElement {
  const { selection, keyboard } = model
  const columns = visibleColumns(model.specs, model.plan.columns)
  const offset = model.lead.cols + 1
  // A column with no value for this row, where the dash would stand: never the title or a control.
  const lacks = ({ spec, planned }: (typeof columns)[number]): boolean =>
    !planned.identity &&
    spec.kind !== 'actions' &&
    spec.kind !== 'spark' &&
    (spec.absent ?? isAbsent)(spec.value(row.original))
  // What `phoneBlank` takes off the card: an editable select stays, it is where the value is set.
  const blanked = (column: (typeof columns)[number]): boolean =>
    model.phoneBlank &&
    !(column.spec.kind === 'select' && column.spec.edit !== undefined) &&
    lacks(column)
  // The cell that speaks a row state's text: the first value column a narrow tier keeps.
  const values = columns.flatMap(({ spec, planned }, index) =>
    planned.identity || spec.kind === 'actions' ? [] : [index],
  )
  // A column the phone card leaves off (hidden, or listed in the detail) cannot speak.
  const onCard = ({ planned }: (typeof columns)[number]): boolean =>
    planned.place !== 'hidden' && !(planned.place === 'detail' && model.detailListed)
  // The list layout (not windowed) is drawn as the phone list row whatever `phone` says.
  const form = model.layout === 'list' ? 'cards' : model.phone
  const shown = (column: (typeof columns)[number]): boolean =>
    form === 'columns'
      ? column.planned.phoneKeep
      : form === 'cards'
        ? column.planned.phoneValue || column.planned.phoneMeta !== null
        : form === 'fields'
          ? onCard(column) && !blanked(column)
          : true
  const firstValue =
    values.find((i) => columns[i]!.planned.priority !== 3 && shown(columns[i]!)) ??
    values.find((i) => shown(columns[i]!)) ??
    values.find((i) => columns[i]!.planned.priority !== 3) ??
    values[0] ??
    -1
  const ticked = selection?.isSelected(row.id) === true
  const active = model.activeId === row.id
  const rowProps = useRowFocusProps(row.id, row.original, keyboard.rowProps(row.id))
  // Controls in a row are tab stops only in the roving stop; a table without one leaves them all. A
  // grid roves its cells, so a control is reached through its cell (Enter or F2), never by Tab.
  const grid = model.variant === 'grid'
  const rowTag = useRowTag(model.id, row.original, rowProps.ref)
  const change = model.getChangeId?.(row.original)
  const changeHover = useChangeHover(change)
  // What the row's tick and menu are named by: its identity cell's text.
  const identity = columns.find(({ planned }) => planned.identity)
  const name =
    identity === undefined
      ? ''
      : shownText(identity.spec, row.original, model.format, model.now, model.zone)
  const tabbable = !grid && rowProps.tabIndex !== -1
  const lead = model.lead.cols
  const actions = model.rowMenu ?? []
  const rowMenu = useRowMenu(model, row)
  // The standard items depend on what was hit, so they are built as the menu opens.
  const [standard, setStandard] = useState<readonly Action[]>([])
  // A row that draws apart: its state for the CSS, and the one text that replaces its value cells.
  const state = model.rowState?.(row.original)
  const stateName = typeof state === 'object' ? state.state : state
  const stateText = typeof state === 'object' ? state.text : undefined
  // A row that carries a bar at its start edge: the tone for the CSS, and the one label it speaks.
  const tone = model.rowTone?.(row.original)
  const toneName = typeof tone === 'object' ? tone.tone : tone
  const toneLabel = typeof tone === 'object' ? tone.label : undefined
  // The bar hangs on the name cell, which every tier keeps, and is placed from the row, so it runs
  // the row's whole height from its start edge however far the cells wrap.
  const toneHost = Math.max(
    0,
    columns.findIndex(({ planned }) => planned.identity),
  )
  // The popup sits in the first cell: a tbody or tr cannot hold the portal's focus guards.
  const popup = rowMenu.enabled ? (
    <ContextMenuContent>
      {actionItems(row.original, actions)}
      {actions.length > 0 && standard.length > 0 && <MenuSeparator />}
      {actionMenuItems(standard, undefined)}
    </ContextMenuContent>
  ) : null
  // A window remounts its rows on every scroll, so only the plain body times an arrival.
  const arrival = rowIndex === undefined ? enterOf(model.enterDelay?.(row.original)) : undefined
  const line = (
    <TableRow
      role="row"
      {...(arrival !== undefined && { className: arrival.className })}
      data-selected={ticked || active ? '' : undefined}
      data-row-state={stateName}
      data-row-tone={toneName}
      aria-current={active ? 'true' : undefined}
      {...(rowIndex !== undefined && { 'aria-rowindex': rowIndex })}
      {...(tree !== undefined && {
        'aria-level': tree.level,
        'aria-setsize': tree.setSize,
        'aria-posinset': tree.posInSet,
        ...(tree.parent && { 'aria-expanded': tree.open }),
        'data-level': String(tree.level),
        ...(tree.context && { 'data-context': '' }),
      })}
      style={
        tree === undefined && arrival === undefined && toneName === undefined
          ? undefined
          : {
              ...(tree !== undefined && ({ '--basalt-table-level': tree.level } as CSSProperties)),
              ...(toneName !== undefined &&
                ({ '--basalt-table-bar': toneColor(toneName) } as CSSProperties)),
              ...arrival?.style,
            }
      }
      {...rowProps}
      {...(change !== undefined && changeRowProps<HTMLElement>(changeHover, rowProps))}
      ref={rowTag}
    >
      {selection !== undefined && (
        <TickCell
          selection={selection}
          id={row.id}
          ticked={ticked}
          tabbable={!grid}
          name={name}
          {...(grid && { cellProps: keyboard.cellProps(row.id, 0) })}
        />
      )}
      <RowNumberCell
        model={model}
        id={row.id}
        {...(grid && { cellProps: keyboard.cellProps(row.id, model.lead.tick ? 1 : 0) })}
      />
      {columns.map((column, index) => {
        const { spec, planned } = column
        const { numeric, className } = alignProps(spec)
        const label = labelOf(planned, spec)
        const replaced = stateText !== undefined && !planned.identity && spec.kind !== 'actions'
        // One text, in the first value cell the narrow tier keeps: the table.css tiers hide the copies
        // in the others, so a phone card prints it once and a wide table is as it was.
        const speaks = replaced && index === firstValue
        // A continuation row of a nested table draws nothing where it has no value, never the dash.
        const blank =
          !replaced && model.blankAbsent && tree !== undefined && tree.level > 1 && lacks(column)
        // A state text stands for the row's values, so the cell that speaks it stays.
        const dropped = !replaced && blanked(column)
        const tint = replaced ? undefined : tintTone(spec.tint?.(row.original))
        return (
          <TableCell
            key={spec.id}
            role={grid ? 'gridcell' : 'cell'}
            aria-colindex={index + offset}
            {...keyboard.cellProps(row.id, index + lead)}
            {...cellAttributes(spec)}
            // A cell a row state replaced shows other text, so it names no column to copy from.
            {...(!replaced && { 'data-column': spec.id })}
            {...(planned.identity && { 'data-record-name': '' })}
            {...tierAttributes(planned, model.detailListed)}
            {...((blank || dropped || (replaced && !speaks)) && { 'data-card': 'hidden' })}
            {...pinEdge(planned)}
            style={pinStyle(planned)}
            data-tint={tint}
            data-current={spec.current === true ? '' : undefined}
            {...(label !== '' && !replaced && { 'data-label': label })}
            numeric={numeric}
            className={spec.wrap ? `${className ?? ''} whitespace-normal` : className}
          >
            {index === 0 && popup}
            {index === toneHost && toneName !== undefined && (
              <>
                <span data-slot="table-row-tone" aria-hidden="true" />
                {toneLabel !== undefined && <span className="sr-only">{toneLabel}. </span>}
              </>
            )}
            {planned.identity && tree !== undefined ? (
              <div className="flex min-w-0 items-center gap-1">
                <TreeLead tree={tree} onToggle={() => model.toggleRow(row.id)} />
                <div className="min-w-0 flex-1 overflow-hidden text-ellipsis">
                  {content(spec, row.original, env, tabbable, grid, name)}
                </div>
                {model.expandable && (
                  <ExpandButton onOpen={() => model.openDetails(row.id)} tabbable={tabbable} />
                )}
              </div>
            ) : planned.identity && model.expandable ? (
              <div className="flex min-w-0 items-center gap-1">
                <div className="min-w-0 flex-1 overflow-hidden text-ellipsis">
                  {content(spec, row.original, env, tabbable, grid, name)}
                </div>
                <ExpandButton onOpen={() => model.openDetails(row.id)} tabbable={tabbable} />
              </div>
            ) : replaced ? (
              <span data-slot="table-row-text" {...(!speaks && { 'data-rest': '' })}>
                {stateText}
              </span>
            ) : blank ? null : (
              content(spec, row.original, env, tabbable, grid, name)
            )}
          </TableCell>
        )
      })}
    </TableRow>
  )
  if (!rowMenu.enabled) return line
  // The row is the trigger: a right click, a long press or Shift+F10 opens the actions the "..."
  // button lists, from the same data, then the standard items.
  return (
    <ContextMenu>
      <ContextMenuTrigger render={line} onMenuHit={(hit) => setStandard(rowMenu.standard(hit))} />
    </ContextMenu>
  )
}

/** One body item: a data row, or the group row of a declared grouping. */
export function BodyItemRow<T>({
  model,
  item,
  env,
  rowIndex,
}: {
  model: TableModel<T>
  item: BodyItem<T>
  env: CellEnv
  rowIndex?: number
}): ReactElement {
  const index = rowIndex === undefined ? {} : { rowIndex }
  return item.type === 'group' ? (
    <GroupRow model={model} item={item} env={env} {...index} />
  ) : (
    <DataRow model={model} row={item.row} env={env} tree={item.tree} {...index} />
  )
}

function Rows<T>({ model }: { model: TableModel<T> }): ReactElement {
  const env = cellEnvOf(model)
  return (
    <>
      {model.items.map((item) => (
        <BodyItemRow key={item.key} model={model} item={item} env={env} />
      ))}
    </>
  )
}

function Arm<T>({ model }: { model: TableModel<T> }): ReactElement {
  const { phase } = model
  switch (phase.tag) {
    case 'loading':
      return <LoadingRows model={model} />
    case 'offline':
      return <OfflineRow model={model} />
    case 'error':
      return <ErrorRow model={model} phase={phase} />
    case 'empty':
      return (
        <EmptyRow
          model={model}
          cause={phase.empty.cause}
          {...(phase.empty.action !== undefined && { action: phase.empty.action })}
          {...(phase.empty.filtered !== undefined && { reset: phase.empty.filtered.reset })}
        />
      )
    default:
      return <Rows model={model} />
  }
}

/**
 * The `<tbody>` of a table: rows, or the arm of the current phase.
 * Context menu: a row with actions or a declared activation (`onRowActivate`, `detail`) lists the
 * actions, then Open, Open in new tab and Copy link where its name is a link, and Copy value for the
 * cell that was hit. The gallery cards list the same.
 *
 * @useWhen a bespoke layout draws the table body itself, inside the `DataTable` scroller
 * @neverWhen the full `DataTable` fits (it already renders the body)
 * @instead DataTable
 *
 * @example
 * <DataTableBody table={t} detail={asideHost} />
 */
export function DataTableBody<T>({
  table: instance,
  detail,
}: {
  table: DataTableInstance<T>
  /** Where a `detail` activation shows its entry. */
  detail?: DetailHost
}): ReactElement {
  const model = modelOf(instance)
  const sheet = useDetailHost(model, detail)
  const onPointerLeave = useRowFocusLeave()
  return (
    <TableBody
      role="rowgroup"
      className={TOUCH_ROW}
      {...bodyDensity(model)}
      {...model.keyboard.rootProps}
      {...(onPointerLeave !== undefined && { onPointerLeave })}
    >
      <PhaseBoundary fallback={({ reset }) => <ErrorRow model={model} retry={reset} />}>
        <Arm model={model} />
      </PhaseBoundary>
      {sheet}
    </TableBody>
  )
}
