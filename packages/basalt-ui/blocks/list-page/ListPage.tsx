import { useControl, useFormat } from 'basalt-ui'
import type { NavTarget } from 'basalt-ui'
import { StatCell, StatGroup } from 'basalt-ui/cards'
import type { QueryStateLike } from 'basalt-ui/cards'
import { todayIn, useCalendarDefaults } from 'basalt-ui/core/zoned'
import { Page, PageBar } from 'basalt-ui/page'
import type { PageAction } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable, useTableViews } from 'basalt-ui/table'
import type { TableState, View, ViewStore } from 'basalt-ui/table'
import { drag } from 'basalt-ui/ui/sortable-list'
import { PackagePlus, Upload } from 'lucide-react'
import type { ReactElement } from 'react'
import { PLANS, STOCK, STOCK_TONE, TAG_TONE } from './model'
import type { Part, Plan } from './model'
import { PartRecord } from './PartRecord'
import { LIST_PAGE_WORDS } from './words'
import type { ListPageWords } from './words'

const c = col<Part>()

/** A saved view's state: the declared table with these filters, this grouping and this layout. */
const viewState = (
  filters: TableState['request']['filters'],
  display: Partial<TableState['display']> = {},
): TableState => ({
  v: 1,
  request: { q: '', filters, sort: [], page: 1, pageSize: 25 },
  display: { visibility: {}, ...display },
})

/** The views the team shares: the tabs of the view row, in this order. */
const seededViews = (words: ListPageWords): View[] => [
  {
    id: 'reorder',
    name: words.views.reorder,
    sharing: 'shared',
    state: viewState([{ id: 'plan', op: 'anyOf', values: ['Reorder'] }]),
  },
  {
    id: 'out',
    name: words.views.out,
    sharing: 'shared',
    state: viewState([{ id: 'stock', op: 'anyOf', values: ['out'] }]),
  },
  {
    id: 'by-category',
    name: words.views.byCategory,
    sharing: 'shared',
    state: viewState([], { groupBy: 'category' }),
  },
  {
    id: 'replenishment',
    name: words.views.replenishment,
    sharing: 'shared',
    state: viewState([], { layout: 'board' }),
  },
  {
    id: 'catalogue',
    name: words.views.catalogue,
    sharing: 'shared',
    state: viewState([], { layout: 'gallery' }),
  },
]

/** Whether a part passes a view's filters: the one predicate the tab counts read. */
const passes = (part: Part, view: View): boolean =>
  view.state.request.filters.every((f) => {
    const value = part[f.id as keyof Part]
    if (f.op !== 'anyOf') return true
    return Array.isArray(value)
      ? value.some((v) => f.values.includes(String(v)))
      : f.values.includes(String(value))
  })

const DAY = 86_400_000

/** The team's views, held in memory over the parts they count: a stand-in for the server that stores and counts them. */
export function createPartViews(
  parts: readonly Part[],
  words: ListPageWords = LIST_PAGE_WORDS,
): ViewStore {
  let views = seededViews(words)
  return {
    share: true,
    list: async () => views,
    save: async (_table, view) => {
      views = views.some((v) => v.id === view.id)
        ? views.map((v) => (v.id === view.id ? view : v))
        : [...views, view]
    },
    remove: async (_table, id) => {
      views = views.filter((v) => v.id !== id)
    },
    reorder: async (_table, ids) => {
      views = ids.flatMap((id) => views.filter((v) => v.id === id))
    },
    // A search term is matched by the table alone, so such a view's count is unknown here.
    count: async (_table, view) =>
      view.state.request.q === '' ? parts.filter((part) => passes(part, view)).length : undefined,
  }
}

/** The parts grid's columns. */
const columnsOf = (
  words: ListPageWords,
  supplierHref: ListPageProps['supplierHref'],
  onReplan: ListPageProps['onReplan'],
) => [
  // The SKU is the record page's subtitle: a nine-column grid has no room for it beside the name.
  c.entity('name', { header: words.columns.part }),
  c.status('stock', {
    header: words.columns.stock,
    options: STOCK,
    labels: words.stock,
    tone: (s) => STOCK_TONE[s],
    filter: 'multi',
  }),
  c.number('onHand', { header: words.columns.onHand, unit: 'pcs' }),
  c.money('value', { header: words.columns.stockValue, currency: 'EUR', footer: 'sum' }),
  c.countdown('nextDelivery', { header: words.columns.nextDelivery }),
  c.select('plan', {
    header: words.columns.replenishment,
    label: (p) => words.replenishmentOf(p.name),
    options: PLANS,
    labels: words.plan,
    filter: 'multi',
    commit: (p, next) => onReplan(new Set([p.id]), next as Plan),
  }),
  c.link('supplier', {
    header: words.columns.supplier,
    href: (p) => supplierHref(p.supplierId),
  }),
  c.person('buyer', { header: words.columns.buyer, filter: 'multi' }),
  c.tags('tags', {
    header: words.columns.tags,
    labels: words.tag,
    tone: (tag) => TAG_TONE[tag as keyof typeof TAG_TONE] ?? 'neutral',
    filter: 'multi',
  }),
  c.text('category', {
    header: words.columns.category,
    labels: words.category,
    priority: 3,
  }),
]

/**
 * The page's URL fields: the table's search, filters, sort and page, and the applied saved view. The
 * route wires `validateSearch` and `middlewares`; the layout and column choices stay on the device.
 */
export const partsControls = defineControls({
  id: 'ref-parts',
  scope: 'page',
  fields: {
    // The codec reads ids, kinds and options only: its labels and handlers are never used.
    table: field.composite(
      tableCodec(
        c.codec(
          columnsOf(
            LIST_PAGE_WORDS,
            () => '' as never,
            () => undefined,
          ),
          // The params name their table, so a link says which state it carries.
          { prefix: 'ref-parts.table' },
        ),
      ),
    ),
    'ref-parts.view': field.string(''),
  },
})

export type ListPageProps = {
  /** The parts query state: its rows and its phase. */
  parts: QueryStateLike & { data?: readonly Part[] | undefined }
  /** The saved views, from `createPartViews`. */
  viewStore: ViewStore
  /** The reading time in ms: countdowns, relative times and the seven-day figure. */
  now: number
  /** Last month's readings the summary strip compares against. */
  baseline: { stockValue: number; deliveries: number }
  /** The link to a supplier's record. */
  supplierHref: (supplierId: string) => NavTarget
  /** Called with the part ids and the new plan on a replan edit or a bulk hold. */
  onReplan: (ids: ReadonlySet<string>, plan: Plan) => void
  /** Called with the edited part when its record's form is saved. */
  onSave: (part: Part) => void
  /** Opens the import flow; without it the page draws no Import action. */
  onImport?: (() => void) | undefined
  /** Opens the new part form; without it the page draws no New part action. */
  onNew?: (() => void) | undefined
  /** Adds the selected parts to the draft order; without it the bulk bar has no such action. */
  onOrder?: ((ids: ReadonlySet<string>) => void) | undefined
  /** The words the page writes; the English default when none is passed. */
  words?: ListPageWords
}

/**
 * The reference list page: one view row (saved views with counts; the table's search, filters, layout,
 * view settings and the one primary), a summary strip, and one grid of parts edge to edge on the work
 * surface; the same set as a board by replenishment and as a gallery. A row opens its part in the corner
 * panel (`Open as` switches it), where Edit swaps the facts for a form.
 */
export function ListPage({
  parts: query,
  viewStore,
  now,
  baseline,
  supplierHref,
  onReplan,
  onSave,
  onImport,
  onNew,
  onOrder,
  words = LIST_PAGE_WORDS,
}: ListPageProps): ReactElement {
  const f = useFormat()
  const { timeZone } = useCalendarDefaults()
  const parts = query.data
  const [applied, setApplied] = useControl(partsControls.field['ref-parts.view'])
  const t = useDataTable<Part>({
    id: 'ref-parts',
    label: words.table,
    columns: columnsOf(words, supplierHref, onReplan),
    data: parts,
    phase: query,
    bodyRows: 24,
    getRowId: (p) => p.id,
    mode: { kind: 'client' },
    now,
    variant: 'grid',
    phone: 'cards',
    detail: (p) => <PartRecord key={p.id} part={p} onSave={onSave} words={words} />,
    detailTitle: (p) => p.name,
    detailDefaultPresent: 'corner',
    empty: { cause: words.emptyCause },
    layouts: ['table', 'board', 'gallery'],
    views: { store: viewStore },
    state: partsControls.field.table,
    selection: {
      bulk: [
        ...(onOrder === undefined
          ? []
          : [
              {
                id: 'order',
                label: words.bulk.order,
                icon: PackagePlus,
                run: ({ rows }: { rows: readonly Part[] }) =>
                  onOrder(new Set(rows.map((r) => r.id))),
              },
            ]),
        {
          id: 'hold',
          label: words.bulk.hold,
          run: ({ rows }) => onReplan(new Set(rows.map((r) => r.id)), 'On hold'),
        },
      ],
    },
  })
  const views = useTableViews(t, {
    view: {
      id: applied === '' ? undefined : applied,
      set: (id) =>
        id === undefined ? partsControls.field['ref-parts.view'].clear() : setApplied(id),
    },
  })

  // The figures read the loaded rows only: while the query is pending or failed each cell shows its phase.
  const all = parts ?? []
  const below = all.filter((p) => p.stock !== 'in-stock')
  const out = all.filter((p) => p.stock === 'out')
  const critical = out.filter((p) => p.tags.includes('critical')).length
  const today = Date.parse(todayIn(now, timeZone))
  const week = all.filter((p) => {
    const days = (Date.parse(p.nextDelivery) - today) / DAY
    return days >= 0 && days <= 7
  }).length
  const ordered = all.filter((p) => p.plan === 'On order').length
  const outOnOrder = out.filter((p) => p.plan === 'On order').length
  const stockValue = all.reduce((sum, p) => sum + p.value, 0)
  const ready = parts !== undefined

  const actions: [PageAction?, PageAction?] = []
  if (onImport !== undefined) {
    actions.push({ id: 'import', label: words.actions.import, icon: Upload, onClick: onImport })
  }
  if (onNew !== undefined) {
    actions.push({
      id: 'new',
      label: words.actions.newPart,
      icon: PackagePlus,
      primary: true,
      onClick: onNew,
    })
  }

  return (
    <Page area="ref-parts" fill>
      <PageBar
        tabs={views.tabs}
        layout={views.layout}
        search={views.search}
        controls={views.controls}
        settings={views.settings}
        actions={actions}
      />
      <div data-shot="summary">
        <StatGroup variant="flush" label={words.summary.inventory}>
          <StatCell
            title={words.summary.stockValue}
            phase={query}
            value={ready ? f.money(stockValue, 'EUR', { maximumFractionDigits: 0 }) : null}
            delta={
              ready
                ? {
                    value: f.money(stockValue - baseline.stockValue, 'EUR', {
                      maximumFractionDigits: 0,
                      signDisplay: 'always',
                    }),
                    polarity: 'neutral',
                    label: words.summary.vs30Days,
                  }
                : undefined
            }
            sub={ready ? words.summary.atUnitCost : undefined}
          />
          <StatCell
            title={words.summary.belowReorder}
            phase={query}
            value={ready ? below.length : null}
            meter={
              ready
                ? {
                    sentence: words.summary.belowSentence(below.length, all.length),
                    value: below.length,
                    max: all.length,
                    caption: words.summary.ofParts(all.length),
                  }
                : undefined
            }
            sub={ready ? words.summary.lowAndOut(below.length - out.length, out.length) : undefined}
          />
          <StatCell
            title={words.summary.outOfStock}
            phase={query}
            value={ready ? out.length : null}
            status={
              ready
                ? critical > 0
                  ? { tone: 'bad', label: words.summary.critical(critical) }
                  : { tone: 'good', label: words.summary.noneCritical }
                : undefined
            }
            sub={ready ? words.summary.alreadyOnOrder(outOnOrder) : undefined}
          />
          <StatCell
            title={words.summary.deliveries}
            phase={query}
            value={ready ? week : null}
            delta={
              ready
                ? {
                    value: `${week - baseline.deliveries >= 0 ? '+' : ''}${week - baseline.deliveries}`,
                    polarity: 'neutral',
                    label: words.summary.vsSevenDaysBefore,
                  }
                : undefined
            }
            sub={ready ? words.summary.partsOnOrder(ordered) : undefined}
          />
        </StatGroup>
      </div>
      {views.chips}
      <div data-shot="parts" className="flex min-h-0 flex-1 flex-col">
        <DataTable table={t} drag={drag} />
      </div>
      {views.panel}
    </Page>
  )
}
