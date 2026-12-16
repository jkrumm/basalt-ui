/**
 * `TableToolbar` (docs/v3/concepts/data-table.md section 3): quick search, the `+ Filter` popover,
 * the chips, the Display popover and the view tabs with their manage-view panel, all writing the
 * table's one state. Below
 * 480 px of the TOOLBAR'S OWN container (not the viewport) the `+ Filter` door and the chips'
 * editors fold into one `Filters (n)` sheet; the swap is CSS on the container, so the server HTML
 * is already right and no observer runs before hydration.
 *
 * Law: the toolbar holds no filter state. Every control reads `model.state` and writes it back
 * through `setRequest` / `setDisplay`, so the chips, the header menu and a cell filter stay in
 * step with it. A write that changes the scope returns to page 1 (`core/state`).
 */
import { useId, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { commitsDraft } from '../../core/commit-key'
import { table } from '../../core/messages/table'
import { Button } from '../../ui/button'
import { Checkbox } from '../../ui/checkbox'
import { Input } from '../../ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import type { PopoverContentProps } from '../../ui/popover'
import { Sheet, SheetContent, SheetTrigger } from '../../ui/sheet'
import type { DataTableInstance } from '../contract'
import { useSearchDraft } from '../core/state'
import { modelOf } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { ChipList } from './chips'
import { AddFilter } from './add-filter'
import { useSearchLabel } from './search-label'
import { FilterEditor } from './toolbar-editor'
import { CategoryOrder } from './category-order'
import { OrderList } from './order-list'
import { activeFilters, filterableSpecs, rankableSpecs } from './toolbar-filters'
import { ViewsBar } from './views'
import type { ViewParam } from './views'
import { isBulkShown, ToolbarBulkBar, useToolbarSlot } from './bulk-bar'

function Search<T>({ model }: { model: TableModel<T> }): ReactElement {
  const searchLabel = useSearchLabel(model.label)
  const search = useSearchDraft(model.state.request.q, (q) => model.state.setRequest({ q }))
  // An IME composition is not a phrase yet: the box shows it, nothing is written until it ends.
  const [composed, setComposed] = useState<string | null>(null)
  return (
    <Input
      type="search"
      aria-label={searchLabel.name}
      placeholder={searchLabel.placeholder}
      className="min-w-32 flex-1"
      value={composed ?? search.draft}
      onChange={(event) => {
        const value = event.currentTarget.value
        if (composed === null) search.change(value)
        else setComposed(value)
      }}
      onCompositionStart={() => setComposed(search.draft)}
      onCompositionEnd={(event) => {
        setComposed(null)
        search.change(event.currentTarget.value)
      }}
      onBlur={search.commit}
      onKeyDown={(event) => {
        if (commitsDraft(event)) search.commit()
      }}
    />
  )
}

/** The room in px under Display's trigger that keeps its popup below: the popup scrolls inside it. */
const DISPLAY_ROOM_BELOW = 192

/** The popup holds its side and shrinks into the room under the trigger instead of flipping. */
const HOLD_BELOW: NonNullable<PopoverContentProps['collisionAvoidance']> = {
  side: 'none',
  align: 'shift',
  fallbackAxisSide: 'none',
}

/**
 * `Display`: which columns the table shows and in what order, written to the device lane
 * (`display.visibility`, `display.order`). The identity column is listed first, always shown and
 * never moved; the trigger names how many columns are hidden. The popup opens below the trigger
 * and scrolls inside the room there; it flips above only when less than `DISPLAY_ROOM_BELOW` is left.
 */
function Display<T>({ model }: { model: TableModel<T> }): ReactElement {
  const t = useMessages(table, common)
  const titleId = useId()
  const { visibility } = model.state.display
  const headerOf = (id: string): string => model.specs.find((spec) => spec.id === id)?.header ?? id
  const identity = model.specs.find((_, index) => model.plan.columns[index]?.identity === true)
  const hidden = model.movable.filter((id) => visibility[id] === false).length
  // A priority 3 column is drawn only from `fullAt` up (the grid never hides one): say so beside it.
  const { fullAt } = model.plan
  const reach = (id: string): string | undefined => {
    const planned = model.plan.columns[model.specs.findIndex((spec) => spec.id === id)]
    if (model.variant === 'grid' || planned?.priority !== 3) return undefined
    return fullAt === null ? t('table.displayNever') : t('table.displayFrom', fullAt)
  }
  const trigger = useRef<HTMLButtonElement>(null)
  const [holdBelow, setHoldBelow] = useState(true)
  return (
    <Popover
      onOpenChange={(open) => {
        const box = trigger.current?.getBoundingClientRect()
        if (open && box !== undefined)
          setHoldBelow(window.innerHeight - box.bottom >= DISPLAY_ROOM_BELOW)
      }}
    >
      <PopoverTrigger render={<Button ref={trigger} />}>
        {hidden > 0 ? t('table.displayHidden', hidden) : t('table.display')}
      </PopoverTrigger>
      <PopoverContent
        aria-label={t('table.display')}
        side="bottom"
        align="end"
        {...(holdBelow && { collisionAvoidance: HOLD_BELOW })}
      >
        <div className="flex min-w-0 flex-col gap-2">
          <span id={titleId} className="font-medium">
            {t('common.columns')}
          </span>
          <OrderList
            order={model.movable}
            labelOf={headerOf}
            labelledBy={titleId}
            onCommit={(id, next) => model.moveColumn(id, next.indexOf(id))}
            lead={
              identity !== undefined && (
                <li className="flex min-h-8 items-center gap-2 pe-2 pointer-coarse:min-h-11">
                  <span aria-hidden="true" className="size-7 shrink-0" />
                  <Checkbox aria-label={identity.header} checked disabled />
                  <span className="min-w-0 flex-1 truncate">{identity.header}</span>
                </li>
              )
            }
            renderItem={(id) => (
              <>
                <Checkbox
                  aria-label={headerOf(id)}
                  checked={visibility[id] !== false}
                  onCheckedChange={(next) =>
                    model.state.setDisplay({ visibility: { ...visibility, [id]: next } })
                  }
                />
                <span className="min-w-0 flex-1 truncate">{headerOf(id)}</span>
                <span
                  data-slot="table-display-reach"
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {reach(id)}
                </span>
              </>
            )}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

/**
 * `Filters (n)`: every filter editor in one sheet, for a toolbar too narrow to fan them out (a phone
 * shows cards, which have no header to open a column's door), and the order list of each ranked
 * status column below them.
 */
function FiltersSheet<T>({ model }: { model: TableModel<T> }): ReactElement | null {
  const t = useMessages(table, common)
  const specs = filterableSpecs(model.specs)
  const ranked = rankableSpecs(model.specs)
  const count = activeFilters(model.state.request.filters, new Set(specs.map((s) => s.id))).length
  if (specs.length === 0 && ranked.length === 0) return null
  return (
    <span data-slot="table-filters-sheet" className="hidden @max-[479.9px]/toolbar:inline-flex">
      <Sheet>
        <SheetTrigger render={<Button />}>{t('common.filtersCount', count)}</SheetTrigger>
        <SheetContent title={t('common.filters')}>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
            {specs.map((spec) => (
              <div key={spec.id} className="flex flex-col gap-1.5">
                <span className="font-medium">{spec.header}</span>
                <FilterEditor model={model} spec={spec} />
              </div>
            ))}
            {ranked.map((spec) => (
              <CategoryOrder key={`order-${spec.id}`} model={model} spec={spec} />
            ))}
            {count > 0 && (
              <Button
                variant="ghost"
                className="justify-start"
                onClick={() => model.state.setRequest({ filters: [] })}
              >
                {t('table.filtersClear')}
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </span>
  )
}

/**
 * The toolbar of a table: the saved views as tabs with Edit view, then search, filters, chips and
 * display. A list page whose `PageBar` holds the views, search and filter (`useTableViews`) draws no toolbar.
 *
 * @useWhen a data table needs search, filters or saved views above it
 * @neverWhen the table is small and fixed (omit the toolbar), or the page owns the filters in a `FilterSet`
 * @instead FilterSet, DataTable
 *
 * @example
 * <TableToolbar table={t} />
 * <DataTable table={t} />
 */
export function TableToolbar<T>({
  table: instance,
  view,
  views = true,
  onExport,
  unsavedDot,
}: {
  table: DataTableInstance<T>
  /** Binds the applied view's id to the route's own search; the table keeps it in memory when omitted. */
  view?: ViewParam
  /** Draws the saved views; `false` where the page's `PageBar` holds them. Default `true`. */
  views?: boolean
  /** Draws Export in the views' menu and panel; the app writes the file. */
  onExport?: () => void
  /** The dot on a saved view's tab while it has unsaved changes. Default `true`. */
  unsavedDot?: boolean
}): ReactElement {
  const model = modelOf(instance)
  useToolbarSlot(model.id)
  return (
    <search
      data-slot="table-toolbar"
      aria-label={model.label}
      className="@container/toolbar flex min-w-0 flex-col gap-2 pb-2"
    >
      {views && <ViewsBar model={model} view={view} onExport={onExport} unsavedDot={unsavedDot} />}
      {/* While rows are ticked the bulk bar takes the search row, at the row's control height, so
          the views above, the chips below and the table do not move. */}
      {isBulkShown(model) ? (
        <ToolbarBulkBar table={instance} />
      ) : (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Search model={model} />
          <span data-slot="table-filter-add" className="inline-flex @max-[479.9px]/toolbar:hidden">
            <AddFilter model={model} />
          </span>
          <FiltersSheet model={model} />
          <Display model={model} />
        </div>
      )}
      <ChipList model={model} />
    </search>
  )
}
