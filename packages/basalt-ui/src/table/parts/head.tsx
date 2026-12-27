/**
 * The table head (docs/v3/concepts/data-table.md sections 4 and 6): one header row of explicit
 * `columnheader` cells inside the scroller, so the sticky head needs no measurement (I13). Every
 * header carries its `aria-colindex`, a sortable one its `aria-sort`, and a kind's alignment,
 * priority and pin go out as `data-*` for the tier CSS.
 */
/* oxlint-disable jsx-a11y/prefer-tag-over-role -- explicit roles keep the table a table under CSS projection (concept section 6, Roselli) */
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement, RefObject } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { cn } from '../../core/cn'
import { InfoText } from '../../core/info-hint'
import { bindContextTrigger, contextHandlers } from '../../core/context-trigger'
import { useMessages } from '../../core/messages/use-messages'
import { table } from '../../core/messages/table'
import { InfoHint } from '../../ui/info-hint'
import { Popover, PopoverContent } from '../../ui/popover'
import { TableHead, TableHeader, TableRow } from '../../ui/table'
import type { DataTableInstance } from '../contract'
import { cellAttributes, tintTone } from '../core/kinds-cells'
import { hasInfo } from '../core/kinds-spec'
import type { KindSpec } from '../core/kinds-spec'
import type { PlannedColumn } from '../core/plan'
import { isUsable } from '../core/filters'
import { modelOf } from '../use-data-table'
import type { SortDirection, TableModel } from '../use-data-table'
import { CategoryOrder } from './category-order'
import { ColumnActionsMenu } from './column-actions'
import { useFilterText } from './filter-text'
import { RowNumberHead } from './row-number'
import { FilterEditor } from './toolbar-editor'
import { openViewPanel } from './view-door'
import { rankableSpecs } from './toolbar-filters'
import { TOUCH_HEAD_ROW } from './touch-rows'
import type { FilterableSpec } from './toolbar-filters'
import { TriStateHeader } from './tri-state-header'

/** The header hint of a status column with definitions: its info, then one 'Label: definition' line per option. */
function infoEntries<T>(spec: KindSpec<T>): string[] {
  const lines = (spec.options ?? []).flatMap((option) => {
    const definition = spec.definitions?.[option]
    return definition === undefined ? [] : [`${spec.labels?.[option] ?? option}: ${definition}`]
  })
  return spec.info === undefined ? lines : [spec.info, ...lines]
}

/** The accessible name of the row-actions column and of each row's trigger. */
export function useActionsLabel(): string {
  return useMessages(table)('table.actions')
}

/** The columns the table draws, in order: the plan's visible ones with their spec. */
export function visibleColumns<T, C extends PlannedColumn>(
  specs: readonly KindSpec<T>[],
  planned: readonly C[],
): { spec: KindSpec<T>; planned: C }[] {
  return planned.flatMap((p, index) => {
    const spec = specs[index]
    return p.visible && spec !== undefined ? [{ spec, planned: p }] : []
  })
}

/** The name a column is read by: its header, or its id when the header is empty. */
export function columnName(spec: Pick<KindSpec<never>, 'header' | 'id'>): string {
  return spec.header === '' ? spec.id : spec.header
}

/** A header as it is heard: its label and its second line (`16 Friday`), its group before it. */
function headerName(spec: Pick<KindSpec<never>, 'header' | 'headerSub' | 'group'>): string {
  return [spec.group, spec.header, spec.headerSub].filter((part) => part !== undefined).join(' ')
}

/**
 * The group row over the header row (`c.run`'s `group`), drawn in the grid look, which keeps every
 * column so a span never outgrows the columns under it. Neighbours that share a group are one cell
 * spanning them; every other column, a pinned one and the lead columns keep an empty cell of their
 * own, so a pinned column's cell stays pinned. A visual row: the group is read in each header's name.
 */
function GroupRow<T>({ model }: { model: TableModel<T> }): ReactElement | null {
  const columns = visibleColumns(model.specs, model.plan.columns)
  if (model.variant !== 'grid' || !columns.some(({ spec }) => spec.group !== undefined)) return null
  const cells: ReactElement[] = []
  for (let index = 0; index < columns.length;) {
    const { spec, planned } = columns[index] as (typeof columns)[number]
    const group = planned.pin === null ? spec.group : undefined
    let span = 1
    while (group !== undefined) {
      const next = columns[index + span]
      if (next === undefined || next.spec.group !== group || next.planned.pin !== null) break
      span++
    }
    cells.push(
      group === undefined ? (
        <TableHead
          key={spec.id}
          data-pin={planned.pin ?? undefined}
          data-identity={planned.identity ? '' : undefined}
          {...pinEdge(planned)}
          style={pinStyle(planned)}
        />
      ) : (
        <TableHead key={spec.id} data-group-head="" colSpan={span}>
          <span className="block truncate">{group}</span>
        </TableHead>
      ),
    )
    index += span
  }
  return (
    // Hidden from assistive tech: each column header's name already carries its group (`November 2 Mo`),
    // so the row indexes of the head, the body and the footer stay as they are.
    <TableRow data-group-row="" aria-hidden="true">
      {model.lead.tick && <TableHead data-kind="tick" />}
      {model.lead.numbers && <TableHead data-kind="row-number" />}
      {cells}
    </TableRow>
  )
}

/** Alignment and numerals of a kind as the `ui/table` cell props. */
export function alignProps(spec: Pick<KindSpec<never>, 'align' | 'numerals'>): {
  numeric: boolean
  className: string
} {
  return {
    numeric: spec.align === 'end',
    className: cn(
      spec.align === 'center' && 'text-center',
      spec.align === 'start' && spec.numerals === 'tabular' && 'tabular-nums',
    ),
  }
}

/** The `data-*` the tier CSS reads off a header or body cell. */
export function tierAttributes(
  planned: PlannedColumn,
  detailListed: boolean,
): Record<string, string | undefined> {
  return {
    'data-col': planned.id,
    'data-priority': planned.priority === null ? undefined : String(planned.priority),
    'data-pin': planned.pin ?? undefined,
    'data-identity': planned.identity ? '' : undefined,
    // The card place the list layout lays a row out by (`layouts/`, `table.css`).
    'data-place': planned.place,
    // A column `phone: 'columns'` leaves off the phone row (the tier CSS reads it only there).
    'data-phone-drop': planned.phoneKeep ? undefined : '',
    // The answering value of the phone list row (`phone: 'cards'`), at its end.
    'data-phone-value': planned.phoneValue ? '' : undefined,
    // The muted line value of the phone list row (`phone: 'cards'`): 1 and 2 share a line, 3 takes its own.
    'data-phone-meta': planned.phoneMeta === null ? undefined : String(planned.phoneMeta),
    // A column left off the phone card: hidden by the display state, or placed in the detail (a meter,
    // a spark, or the overflow of the card's six meta values), which the row's derived detail sheet
    // lists; a custom `detail` render lists only what it writes, so there the column (the overflow
    // past six meta values included) stays on the card rather than become unreachable.
    'data-card':
      planned.place === 'hidden' || (planned.place === 'detail' && detailListed)
        ? 'hidden'
        : undefined,
    // The column is in the detail without asking for it (its kind's default, or its slot was full): no phone card shows it, and `shot detect` names it.
    'data-card-left':
      planned.place === 'detail' && detailListed && !planned.cardDetail ? '' : undefined,
  }
}

/**
 * The inline offset of a start-pinned cell (`--basalt-table-pin-at`): the tick column and the pinned columns
 * before it. The grid look reads it, so several pinned columns stack instead of overlapping.
 */
export function pinStyle(planned: PlannedColumn & { pinAt?: number }): CSSProperties | undefined {
  if (planned.pin !== 'start' || planned.pinAt === undefined) return undefined
  return { ['--basalt-table-pin-at' as string]: `${planned.pinAt}px` }
}

/** `data-pin-edge` on the cells of the last start-pinned column: the one that casts the scroll shadow. */
export function pinEdge(planned: PlannedColumn & { pinEdge?: boolean }): {
  'data-pin-edge'?: ''
} {
  return planned.pinEdge === true ? { 'data-pin-edge': '' } : {}
}

/** One arrow press moves a column edge this far; with Shift, `RESIZE_STEP_WIDE_PX`. */
export const RESIZE_STEP_PX = 8
export const RESIZE_STEP_WIDE_PX = 40

/** The width the header cell of a handle is drawn at, or `fallback` where it has no box (a hidden head). */
function drawnWidth(handle: HTMLElement, fallback: number): number {
  const cell = handle.closest('th')
  const width = cell === null ? 0 : Math.round(cell.getBoundingClientRect().width)
  return width > 0 ? width : fallback
}

/**
 * The resize handle on a header's end edge: a focusable separator whose value is the column's width.
 * A drag previews the width and writes it to the view on release; Left and Right move the edge by
 * 8 px (Shift 40), Home and End go to the kind's minimum and the maximum, Enter and a double-click
 * return the column to its kind's width. In a right-to-left table the edge moves the other way.
 */
function ResizeHandle<T>({
  model,
  spec,
}: {
  model: TableModel<T>
  spec: KindSpec<T>
}): ReactElement {
  const t = useMessages(table)
  const { px: planned, min, max } = model.widthOf(spec.id)
  const stored = model.state.display.widths?.[spec.id]
  const resized = stored !== undefined
  const drag = useRef<{ x: number; px: number; sign: 1 | -1; moved: boolean } | null>(null)
  const [active, setActive] = useState(false)
  // A flexible column is drawn wider than its planned floor: an edge moves from the width on screen,
  // read from the header cell when the handle is focused or pressed and after each layout below.
  const [drawn, setDrawn] = useState<number | null>(null)
  const widthOn = (handle: HTMLElement): number => (resized ? planned : drawnWidth(handle, planned))
  // An unresized column reads the width the plan draws, after every layout that can move it: a reset
  // from here or the column menu, a preview, a cancelled drag.
  const ref = useRef<HTMLDivElement>(null)
  useIsomorphicLayoutEffect(() => {
    const handle = ref.current
    if (handle !== null && stored === undefined) setDrawn(drawnWidth(handle, planned))
  }, [stored, planned])
  const px = resized ? planned : (drawn ?? planned)
  const widthAt = (event: PointerEvent<HTMLElement>): number | null => {
    const start = drag.current
    if (start === null) return null
    const delta = (event.clientX - start.x) * start.sign
    if (Math.abs(delta) >= 1) start.moved = true
    return start.px + delta
  }
  const end = (event: PointerEvent<HTMLElement>, commit: boolean): void => {
    const next = widthAt(event)
    const moved = drag.current?.moved === true
    drag.current = null
    setActive(false)
    if (commit && moved && next !== null) model.setWidth(spec.id, next)
    else model.previewWidth(spec.id, null)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const px = widthOn(event.currentTarget)
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const step = (event.shiftKey ? RESIZE_STEP_WIDE_PX : RESIZE_STEP_PX) * (rtl ? -1 : 1)
    const next =
      event.key === 'ArrowRight'
        ? px + step
        : event.key === 'ArrowLeft'
          ? px - step
          : event.key === 'Home'
            ? min
            : event.key === 'End'
              ? max
              : event.key === 'Enter'
                ? undefined
                : null
    if (next === null) return
    event.preventDefault()
    event.stopPropagation()
    model.setWidth(spec.id, next)
  }
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- a focusable separator is the WAI-ARIA window-splitter pattern: its value moves with the keys
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label={t('table.resizeColumn', columnName(spec))}
      aria-valuenow={Math.round(px)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onFocus={(event) => setDrawn(widthOn(event.currentTarget))}
      data-slot="table-resize"
      data-context-native=""
      data-active={active ? '' : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
        drag.current = {
          x: event.clientX,
          px: widthOn(event.currentTarget),
          sign: rtl ? -1 : 1,
          moved: false,
        }
        setActive(true)
      }}
      onPointerMove={(event) => {
        const next = widthAt(event)
        if (next !== null && drag.current?.moved === true) model.previewWidth(spec.id, next)
      }}
      onPointerUp={(event) => end(event, true)}
      onPointerCancel={(event) => end(event, false)}
      onDoubleClick={(event) => {
        event.stopPropagation()
        model.setWidth(spec.id, undefined)
      }}
      onKeyDown={onKeyDown}
    />
  )
}

const ARIA_SORT: Record<SortDirection, 'ascending' | 'descending' | 'none'> = {
  asc: 'ascending',
  desc: 'descending',
  none: 'none',
}

/**
 * The sort arrow a sorted column shows after its label: up ascending, down descending. It is the header's state,
 * chrome, so it takes the ink and never the accent (rubric Craft 4); the filter mark beside it is the same.
 */
function SortArrow({ direction }: { direction: 'asc' | 'desc' }): ReactElement {
  return (
    <svg
      data-slot="table-sort-mark"
      data-direction={direction}
      viewBox="0 0 16 16"
      className="size-3 shrink-0 text-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === 'asc' ? 'M8 13V3M4 7l4-4 4 4' : 'M8 3v10M4 9l4 4 4-4'} />
    </svg>
  )
}

/** The one mark a filtered column shows after its label. */
function FilterMark(): ReactElement {
  return (
    <svg
      data-slot="table-filter-mark"
      viewBox="0 0 16 16"
      className="size-3 shrink-0 text-foreground"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M2 3h12l-4.5 5.5V13l-3 1.5V8.5z" />
    </svg>
  )
}

/** The inset a header keeps at its end over a figure's trailing slots: the arrow (14 px and its gap), the age (60 px and its gap). */
const TRAIL_INSET: Readonly<Record<NonNullable<KindSpec<never>['trail']>, string>> = {
  trend: 'pe-5',
  age: 'pe-16.5',
  both: 'pe-21.5',
}
/** The same inset with an info mark (24 px) in it, after the label, over the slots. */
const TRAIL_INSET_INFO: Readonly<Record<NonNullable<KindSpec<never>['trail']>, string>> = {
  trend: 'pe-0',
  age: 'pe-10.5',
  both: 'pe-15.5',
}

/** The header's label: the column's icon (unless the table turned icons off), then its text and its second line. */
function HeaderLabel<T>({ spec, icons }: { spec: KindSpec<T>; icons: boolean }): ReactElement {
  const Icon = icons ? spec.headerIcon : undefined
  const text =
    spec.headerSub === undefined ? (
      <span className="min-w-0 truncate" title={spec.header}>
        {spec.header}
      </span>
    ) : (
      <span
        data-slot="table-head-lines"
        className="flex min-w-0 flex-col leading-4"
        title={`${spec.header} ${spec.headerSub}`}
      >
        <span className="truncate">{spec.header}</span>
        <span data-slot="table-head-sub" className="truncate font-normal">
          {spec.headerSub}
        </span>
      </span>
    )
  if (Icon === undefined) return text
  return (
    <span data-slot="table-head-label" className="inline-flex min-w-0 items-center gap-1.5">
      <Icon aria-hidden="true" size={16} className="size-icon shrink-0 text-muted-foreground" />
      {text}
    </span>
  )
}

/**
 * A right click, a long press and Shift+F10 anywhere on the header cell open the column's menu, the
 * one its button opens (sort, filter, move, pin, group, hide).
 */
function useHeaderContextMenu(content: RefObject<HTMLElement | null>, onOpen: () => void): void {
  const open = useRef(onOpen)
  useEffect(() => {
    open.current = onOpen
  })
  useEffect(() => {
    const cell = content.current?.closest<HTMLElement>('th') ?? null
    if (cell === null) return
    return bindContextTrigger(
      cell,
      contextHandlers(() => ({ onOpen: () => open.current(), disabled: false })),
    )
  }, [content])
}

/** The flex box of a header: its alignment, and the inset over a figure's trailing slots. */
function headerBoxClass<T>(spec: KindSpec<T>, numeric: boolean): string {
  return cn(
    'flex min-w-0',
    numeric && 'justify-end',
    numeric &&
      spec.trail !== undefined &&
      (hasInfo(spec) ? TRAIL_INSET_INFO : TRAIL_INSET)[spec.trail],
    spec.align === 'center' && 'justify-center',
  )
}

/** The header's info mark, when the column has one. */
function HeaderInfo<T>({
  spec,
  numeric,
}: {
  spec: KindSpec<T>
  numeric: boolean
}): ReactElement | null {
  if (!hasInfo(spec)) return null
  return (
    // The mark follows the label counted from the aligned edge: after it on the left, on the outer (left) side of a
    // right-aligned label, whose edge stays on the figures' edge. Over a figure's slots it sits in the inset.
    // Its ring is inset: the head's row has no room for an offset ring at the scroller's top edge.
    <InfoHint
      label={spec.header}
      className={cn(
        '-my-1 self-center focus-visible:-outline-offset-2',
        numeric && spec.trail === undefined && '-order-1',
      )}
    >
      {spec.definitions === undefined ? spec.info : <InfoText info={infoEntries(spec)} />}
    </InfoHint>
  )
}

/**
 * One header at rest: its label (and its icon where header icons are on), and only the state it holds: a sorted column adds its
 * direction arrow, a filtered column one mark, each named for assistive tech (`aria-sort` stays on the
 * cell). The whole content is one button that opens the column's one menu, by click, tap or the
 * keyboard; the menu's `Filter column...` and `Order categories...` open their panel in a popover
 * anchored to the header, so the editor sits under the column it filters, and focus returns to the
 * header button when it closes.
 */
function HeaderContent<T>({
  instance,
  model,
  spec,
  numeric,
  direction,
}: {
  instance: DataTableInstance<T>
  model: TableModel<T>
  spec: KindSpec<T>
  numeric: boolean
  direction: SortDirection
}): ReactElement {
  const t = useMessages(table)
  const textOf = useFilterText()
  const titleId = useId()
  const anchor = useRef<HTMLDivElement | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const [panel, setPanel] = useState<'filter' | 'order' | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  useHeaderContextMenu(anchor, () => setMenuOpen(true))
  const filterable = spec.filter !== null
  const rankable = rankableSpecs([spec]).length > 0
  const active = model.state.request.filters.find(
    (f) => f.id === spec.id && isUsable(f.op, f.values),
  )
  // The button reads as the column and the state it holds: "Amount (EUR), sorted ascending, filtered: over 100".
  const name = [
    headerName(spec),
    direction === 'asc' && t('table.sortedAsc'),
    direction === 'desc' && t('table.sortedDesc'),
    active !== undefined && t('table.filteredBy', textOf(spec, active).value),
  ]
    .filter((part): part is string => typeof part === 'string')
    .join(', ')
  return (
    <div ref={anchor} className={headerBoxClass(spec, numeric)}>
      <ColumnActionsMenu
        table={instance}
        column={spec.id}
        triggerRef={trigger}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={name}
        {...(filterable && {
          // The menu's Filter column... edits in the manage-view panel while one is mounted for the table.
          onFilter: () => {
            if (!openViewPanel(model.id, `filter:${spec.id}`)) setPanel('filter')
          },
        })}
        {...(rankable && { onOrder: () => setPanel('order') })}
        className={cn(
          'group/sort inline-flex min-h-6 max-w-full min-w-6 items-center gap-1 rounded-chip',
          'hover:text-foreground data-popup-open:text-foreground',
          numeric && 'flex-row-reverse justify-start',
          // Two lines fill the head row, so an offset ring would be clipped at the scroller's top edge.
          spec.headerSub !== undefined && 'focus-visible:-outline-offset-2',
        )}
      >
        <HeaderLabel spec={spec} icons={model.headerIcons} />
        {direction !== 'none' && <SortArrow direction={direction} />}
        {active !== undefined && <FilterMark />}
      </ColumnActionsMenu>
      <HeaderInfo spec={spec} numeric={numeric} />
      <Popover
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null)
        }}
      >
        <PopoverContent
          anchor={anchor}
          align={numeric ? 'end' : 'start'}
          finalFocus={trigger}
          aria-labelledby={titleId}
          {...(spec.filter === 'range' && panel === 'filter' && { className: 'w-80' })}
        >
          {panel === 'order' ? (
            <CategoryOrder model={model} spec={spec} titleId={titleId} />
          ) : (
            <div className="flex min-w-0 flex-col gap-2">
              <span id={titleId} className="font-medium">
                {t('table.filterOf', spec.header)}
              </span>
              {filterable && (
                <FilterEditor model={model} spec={spec as KindSpec<T> & FilterableSpec} />
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}

/** A header of `columnMenu: false`: the label and the state it holds as text, nothing to focus but the info mark. */
function PlainHeader<T>({
  model,
  spec,
  numeric,
  direction,
}: {
  model: TableModel<T>
  spec: KindSpec<T>
  numeric: boolean
  direction: SortDirection
}): ReactElement {
  const t = useMessages(table)
  const textOf = useFilterText()
  const active = model.state.request.filters.find(
    (f) => f.id === spec.id && isUsable(f.op, f.values),
  )
  return (
    <div className={headerBoxClass(spec, numeric)}>
      <span
        className={cn(
          'inline-flex min-h-6 max-w-full min-w-6 items-center gap-1',
          numeric && 'flex-row-reverse justify-start',
        )}
      >
        <HeaderLabel spec={spec} icons={model.headerIcons} />
        {direction !== 'none' && <SortArrow direction={direction} />}
        {active !== undefined && (
          <span
            role="img"
            aria-label={t('table.filteredBy', textOf(spec, active).value)}
            className="inline-flex shrink-0"
          >
            <FilterMark />
          </span>
        )}
      </span>
      <HeaderInfo spec={spec} numeric={numeric} />
    </div>
  )
}

/**
 * The header row of a table. Pass the instance `useDataTable` returned; `DataTable` composes it.
 * Context menu: a right click, a long press or Shift+F10 on a header cell opens the column's menu
 * (sort, filter, move, pin in the grid, group, hide).
 *
 * @useWhen a bespoke layout draws the table's head itself, inside the `DataTable` scroller
 * @neverWhen the full `DataTable` fits (it already renders the head)
 *
 * @example
 * <DataTableHead table={t} />
 */
export function DataTableHead<T>({
  table: instance,
  rowIndex,
}: {
  table: DataTableInstance<T>
  /** `aria-rowindex` in a virtual window, where the head is a row of a longer table. */
  rowIndex?: number
}): ReactElement {
  const model = modelOf(instance)
  const t = useMessages(table)
  const offset = model.lead.cols + 1

  return (
    <TableHeader role="rowgroup" className={TOUCH_HEAD_ROW}>
      <GroupRow model={model} />
      <TableRow role="row" {...(rowIndex !== undefined && { 'aria-rowindex': rowIndex })}>
        <TriStateHeader model={model} />
        <RowNumberHead model={model} />
        {visibleColumns(model.specs, model.plan.columns).map(({ spec, planned }, index) => {
          const direction = model.sortOf(spec.id)
          const sortable = spec.sort !== null
          const { numeric, className } = alignProps(spec)
          return (
            <TableHead
              key={spec.id}
              role="columnheader"
              aria-colindex={index + offset}
              {...(sortable && {
                'aria-sort': ARIA_SORT[direction],
                'aria-label': headerName(spec),
              })}
              data-tone={spec.headerTone === undefined ? undefined : tintTone(spec.headerTone)}
              data-current={spec.current === true ? '' : undefined}
              // Its column menu answers a right click and a long press (`useHeaderContextMenu`).
              {...(spec.kind !== 'actions' && model.columnMenu && { 'data-context-trigger': '' })}
              {...cellAttributes(spec)}
              {...tierAttributes(planned, model.detailListed)}
              {...pinEdge(planned)}
              style={pinStyle(planned)}
              numeric={numeric}
              className={cn('group/head', className)}
            >
              {spec.kind === 'actions' ? (
                <span className="sr-only">
                  {spec.header === '' ? t('table.actionsHeader') : spec.header}
                </span>
              ) : !model.columnMenu ? (
                <PlainHeader model={model} spec={spec} numeric={numeric} direction={direction} />
              ) : (
                <HeaderContent
                  instance={instance}
                  model={model}
                  spec={spec}
                  numeric={numeric}
                  direction={direction}
                />
              )}
              {model.resizable(spec.id) && <ResizeHandle model={model} spec={spec} />}
            </TableHead>
          )
        })}
      </TableRow>
    </TableHeader>
  )
}
