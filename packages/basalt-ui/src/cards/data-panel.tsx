import { useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import { HostTitleContext } from '../core/could-not-load'
import { FrameArmContext } from '../core/frame-arm'
import { PhaseBoundary } from '../core/phase-boundary'
import { keptOf, resolveFrame } from '../core/phase'
import { cn } from '../core/cn'
import { enterOf } from '../core/enter'
import { Facts, FrameHeadBand, HeadTool } from '../core/frame-head'
import {
  FrameFooterRow,
  FrameLegend,
  FrameStripRow,
  FrameTabsRow,
  regionPhaseOf,
} from '../core/frame-regions'
import { FrameTilesRow } from '../core/frame-tiles'
import type { RegionPhase } from '../core/frame-regions'
import type { FramePane, FrameState } from '../core/phase'
import { Card, CardPhase, Inset } from '../ui/card'
import type { DataPanelProps } from './contract'
import { FrameDepthContext, MAX_DEPTH, MAX_INLINE_CONTROLS, warnOnce } from './stat-group-shared'

/** The legend row of a card, under its head; `BarList` draws it too. */
export { FrameLegend as Legend }

/** The readout line of a pane head: the one box a hover may change, held at its width while empty. */
const PANE_READOUT =
  'ml-auto flex h-4 min-w-0 flex-1 items-center justify-end text-xs leading-4 tabular-nums text-muted-foreground'

/**
 * The chart pane beside a panel's body: a small head (title, facts and the readout, one button), the
 * chart box and its legend. It shares the panel's phase, so a loading panel draws a loading pane, and
 * a failed one names the pane ("Could not load “Budget index”."); in the panel's empty phase the pane
 * holds its box and says nothing, since the panel says the cause once. From the wide class it fills
 * the body's height right of it, behind a hairline; narrower it sits under the body, 240 px tall.
 */
function Pane({
  pane,
  state,
  phase,
}: {
  pane: FramePane
  state: FrameState
  phase: RegionPhase
}): ReactElement {
  const resolved = resolveFrame(state, 'DataPanel')
  const shows = resolved.body
  const factsLine = pane.subtitle !== undefined || pane.readout !== undefined
  return (
    <section
      data-slot="data-panel-pane"
      aria-label={pane.title}
      className="-mx-(--basalt-card-region-x) -mb-3 mt-3 flex min-w-0 flex-col gap-2 border-t border-border px-(--basalt-card-region-x) py-3 @wide:my-[calc(var(--spacing)*-3)] @wide:mr-[calc(var(--basalt-card-region-x)*-1)] @wide:ml-0 @wide:border-t-0 @wide:border-l"
    >
      <div className="flex min-h-7 min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-sm font-medium text-foreground">{pane.title}</p>
          {factsLine && (
            <div className="flex h-4 min-w-0 items-center gap-2 text-xs text-muted-foreground">
              {pane.subtitle !== undefined && (
                <p className="m-0 flex min-w-0 shrink">
                  <Facts facts={pane.subtitle} />
                </p>
              )}
              {pane.readout !== undefined && (
                <p
                  data-slot="chart-readout"
                  aria-hidden={shows ? undefined : 'true'}
                  className={cn('m-0', PANE_READOUT)}
                >
                  <span
                    data-monospace={pane.readoutMono === true ? '' : undefined}
                    className={cn('min-w-0 truncate', pane.readoutMono === true && 'font-mono')}
                  >
                    {shows ? pane.readout : null}
                  </span>
                </p>
              )}
            </div>
          )}
        </div>
        {pane.action !== undefined && <HeadTool action={pane.action} />}
      </div>
      {resolved.tag === 'empty' ? (
        // The panel says the cause; a second arm here would say it twice.
        <div
          data-slot="card-phase"
          data-phase="empty"
          className="relative min-h-24 min-w-0 flex-1 @max-wide:h-60 @max-wide:flex-none"
        />
      ) : (
        <HostTitleContext.Provider value={pane.title}>
          <CardPhase
            phase={state.phase}
            empty={state.empty}
            staleLine={keptOf(resolved) === undefined ? 'corner' : 'body'}
            height="fill"
            className="@max-wide:h-60 @max-wide:flex-none"
          >
            {(box) => (
              <div className="h-full min-h-0 [&>[data-basalt-chart]]:h-full">{pane.chart(box)}</div>
            )}
          </CardPhase>
        </HostTitleContext.Provider>
      )}
      {pane.legend !== undefined && pane.legend.length > 0 && (
        <FrameLegend entries={pane.legend} phase={phase} inline />
      )}
    </section>
  )
}

/**
 * The short chart over a panel's body (`chart`): a box of its own height at the top of the body column,
 * outside the body box, so the body stays a bare table that sizes itself. It shares the panel's phase:
 * a skeleton while loading, the chart in ready and stale. In the empty, error and offline phases it holds
 * its height and says nothing, since the body's own arm says the cause once.
 */
function HeadChart({
  chart,
  state,
}: {
  chart: NonNullable<DataPanelProps['chart']>
  state: FrameState
}): ReactElement {
  const resolved = resolveFrame(state, 'DataPanel')
  const height = Math.max(0, Math.round(chart.height ?? HEAD_CHART_HEIGHT))
  if (!resolved.body && resolved.tag !== 'loading') {
    return (
      <div
        data-slot="card-phase"
        data-phase={resolved.tag}
        style={{ height }}
        className="relative min-w-0 shrink-0 overflow-clip"
      />
    )
  }
  return (
    <HostTitleContext.Provider value={chart.label}>
      <CardPhase phase={state.phase} empty={state.empty} height={height} staleLine="body">
        {(box) => (
          <div
            data-slot="data-panel-chart"
            className="h-full min-h-0 [&>[data-basalt-chart]]:h-full"
          >
            {chart.chart(box)}
          </div>
        )}
      </CardPhase>
    </HostTitleContext.Provider>
  )
}

/** The height of the chart over the body when `chart` names none. */
const HEAD_CHART_HEIGHT = 72

/** The focus ring's reach past a control (outline width plus offset): a paged body ends this far under its pager's controls, and the pager is inset this far on each side (`px-1`), since the box and the card phase clip at the table's edges. */
const RING_ROOM_PX = 4

/** The row height a `{ rows }` body is declared in until the table's row token is read: the `:root` default (dense) density, 2rem. */
const DEFAULT_ROW = 32

/**
 * The phase arms (error, empty) are laid out for 96 px, so a panel never draws a body shorter than
 * that, whatever `bodySize` asks for.
 */
const MIN_BODY = 96

/**
 * The body box height `bodySize` declares. A `rows` count is table rows at the table's row height
 * (`--basalt-row-h`, the head row included), so it is `rows` times that height. An error or empty
 * table may grow beyond it to show its message and action.
 */
const bodyHeightOf = (size: DataPanelProps['bodySize'], rowPx: number): number => {
  const px = 'rows' in size ? Math.max(0, Math.round(size.rows)) * rowPx : Math.round(size.height)
  return Math.max(MIN_BODY, px)
}

/**
 * The same height as `bodyHeightOf` for a `rows` body, as CSS: the table row token is read by the
 * browser (the coarse-pointer tier is taller than the dense one), so the server HTML and the first client
 * render are one height before the token is measured. The fallback is the `:root` default, 2rem. The
 * `MIN_BODY` floor is `min-h-24` (6rem, 96 px) on the same box.
 */
const rowsHeightCss = (rows: number): string =>
  `calc(${Math.max(0, Math.round(rows))} * var(--basalt-row-h, 2rem))`

/**
 * The tallest phone row the kit draws: a title, two muted values and the answer, 66 px at 390 px, 74 px
 * where `onRowActivate` adds the Details door (a list with a third `card: 'meta'` line is taller and
 * names its `cardHeight`). Until a list is measured, a loading frame of a
 * `rows` body gives each data row one row this tall, so it never ends shorter than the loaded list.
 */
const CARD_TALL = 74

/** One phone card's px in a `rows` body: the `cardHeight` it names, else {@link CARD_TALL}. */
const cardHeightOf = (size: DataPanelProps['bodySize']): number =>
  'rows' in size ? Math.max(0, Math.round(size.cardHeight ?? CARD_TALL)) : CARD_TALL

/** The data rows a `rows` body names: its rows less the head row, at least one. */
const dataRowsOf = (size: DataPanelProps['bodySize']): number =>
  'rows' in size ? Math.max(1, Math.round(size.rows) - 1) : 1

/** The table row height token, in px: the rows the desktop box holds are counted in it. */
function rowHeightOf(el: HTMLElement): number {
  const raw = getComputedStyle(el).getPropertyValue('--basalt-row-h').trim()
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n)) return DEFAULT_ROW
  return raw.endsWith('rem')
    ? n * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    : n
}

/** The table row height in px, read once the panel is mounted and before paint: a `rows` body is that many rows tall. */
function useRowPx(ref: RefObject<HTMLElement | null>, enabled: boolean): number {
  const [px, setPx] = useState(DEFAULT_ROW)
  useLayoutEffect(() => {
    const measure = (): void => {
      const el = ref.current
      if (!enabled || el === null) return
      const next = rowHeightOf(el)
      setPx((was) => (was === next ? was : next))
    }
    measure()
    return undefined
  })
  return px
}

/**
 * The height the layout gives the body box when it asks for `asked`: more only where a grid row
 * stretches the panel. The box states the height the last measure chose, so it asks for `asked` while
 * it is read: comparing against its own last answer flips between the two for good where a row ends on
 * the box's edge (React #185).
 */
function roomOf(phaseBox: HTMLElement | null, asked: number): number {
  if (phaseBox === null) return asked
  const stated = phaseBox.style.height
  phaseBox.style.height = `${asked}px`
  const room = phaseBox.clientHeight
  phaseBox.style.height = stated
  return room
}

/**
 * A `{ rows }` body shows whole rows. As a table its rows run past the declared height, the rows
 * are cut after the last one that fits, so no row is clipped through its text; a table that fits
 * takes the height of its rows, so no blank row is left under the last one; in a grid row that stretches the panel
 * the table takes the whole box and its rows share the extra height, so no band is left under the last row. The loading skeleton
 * still draws the declared height. As phone cards (the table's rows are grids) the cards are taller
 * than a table row, so the box takes the height of the data cards its rows name (`dataRowsOf`: the
 * rows less the head row): every one of them is whole, none is left behind the box, and a shorter
 * list ends at its last card. The measure reads the rows against the declared height, or the taller
 * box a stretched grid row gives the panel, so it holds under a resize and a refetch. Bodies that draw no table rows get no cut.
 * A table with its own pager is not cut: its page size decides its rows, and the box ends under the pager.
 * A table with a footer is not cut either: the box ends under the footer, unless the table scrolls in a port of its own.
 */
function useWholeRows(
  size: DataPanelProps['bodySize'],
  declared: number,
): {
  ref: RefObject<HTMLDivElement | null>
  fit: number | undefined
  cards: boolean
  measured: boolean
  /** Every row fits and a stretched grid row left room: the table takes the box, its rows share the extra. */
  fills: boolean
} {
  const ref = useRef<HTMLDivElement | null>(null)
  const [snapped, setSnapped] = useState<{
    fit: number | undefined
    cards: boolean
    measured: boolean
    fills: boolean
  }>({
    fit: undefined,
    cards: false,
    measured: false,
    fills: false,
  })
  const enabled = 'rows' in size
  const dataRows = dataRowsOf(size)
  useLayoutEffect(() => {
    const box = ref.current?.querySelector('[data-slot="data-panel-rows"]')
    if (!enabled || !(box instanceof HTMLElement)) return undefined
    const measure = (): void => {
      // The rows are measured at their own height, so the stretch (a table that fills the box) is off while they are read, and stays off for a body with no rows.
      box.removeAttribute('data-fill')
      const rows = box.querySelectorAll('tbody [data-slot="table-row"]')
      const first = rows[0]
      // A table's empty or failed message is no data row: measuring it would shrink the held box to it.
      if (first === undefined || first.querySelector('[data-message]') !== null) return
      // A row's place in the box is its place in the table's own scroll: a focus that scrolls the table to a row must not move where the rows end.
      const scroller = box.querySelector('[data-slot="table-scroller"]')
      const top = box.getBoundingClientRect().top - (scroller?.scrollTop ?? 0)
      // A table that pages itself (pages or Load more) shows what it loaded whole: the box ends under its pager, which a cut at the rows would hide,
      // with ring room under its lowest control, so a focused page button is not clipped by the box.
      const pager = box.querySelector('[data-slot="table-pager"]')
      if (pager !== null) {
        let lowest = pager.getBoundingClientRect().bottom
        for (const control of pager.querySelectorAll('button, select, input')) {
          lowest = Math.max(lowest, control.getBoundingClientRect().bottom + RING_ROOM_PX)
        }
        const bottom = Math.ceil(lowest - box.getBoundingClientRect().top)
        const cards = getComputedStyle(first).display === 'grid'
        setSnapped((was) =>
          was.cards === cards && was.fit === bottom && was.measured && !was.fills
            ? was
            : { fit: bottom, cards, measured: true, fills: false },
        )
        return
      }
      // A footer sits under every row, so a cut at the rows would hide it: the table is left uncut, as a paged one is.
      // A table that scrolls in a port of its own (`height="fill"`, windowed) keeps the box it is given.
      const foot = box.querySelector('[data-slot="table-footer"]')
      if (scroller !== null && foot !== null && foot.getClientRects().length > 0) {
        const bounded = scroller.hasAttribute('data-bounded')
        const end = Math.ceil(
          bounded
            ? foot.getBoundingClientRect().bottom - top
            : scroller.getBoundingClientRect().bottom - box.getBoundingClientRect().top,
        )
        const asked = Math.max(MIN_BODY, bounded ? Math.min(declared, end) : end)
        const room = roomOf(box.parentElement, asked)
        const grown = room > asked + 0.5
        const next = bounded ? Math.min(end, grown ? Math.max(declared, room) : declared) : end
        const fills = grown && room > end + 1
        if (fills) box.setAttribute('data-fill', '')
        const cards = getComputedStyle(first).display === 'grid'
        setSnapped((was) =>
          was.cards === cards && was.fit === next && was.measured && was.fills === fills
            ? was
            : { fit: next, cards, measured: true, fills },
        )
        return
      }
      if (getComputedStyle(first).display === 'grid') {
        const last = rows[Math.min(dataRows, rows.length) - 1]!
        const bottom = Math.ceil(last.getBoundingClientRect().bottom - top)
        setSnapped((was) =>
          was.cards && was.fit === bottom && was.measured && !was.fills
            ? was
            : { fit: bottom, cards: true, measured: true, fills: false },
        )
        return
      }
      const last = rows[rows.length - 1]!.getBoundingClientRect().bottom - top
      // A panel stretched by its grid row has more room than its rows or its declared height ask for:
      // cut at the box it has. A loading estimate is not room.
      const asked = Math.max(MIN_BODY, Math.min(declared, Math.ceil(last)))
      const room = roomOf(box.parentElement, asked)
      const grown = room > asked + 0.5
      const limit = grown ? Math.max(declared, room) : declared
      let fit: number | undefined
      for (const row of rows) {
        const bottom = row.getBoundingClientRect().bottom - top
        if (bottom <= limit + 0.5) fit = bottom
      }
      const next = fit === undefined ? undefined : Math.ceil(fit)
      // Every row fits and the stretched grid row left room under them: the table takes the box, so no blank band is left.
      const fills = grown && last <= limit + 0.5 && room > Math.ceil(last) + 1
      if (fills) box.setAttribute('data-fill', '')
      setSnapped((was) =>
        !was.cards && was.fit === next && was.measured && was.fills === fills
          ? was
          : { fit: next, cards: false, measured: true, fills },
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    for (const child of box.children) observer.observe(child)
    // A row that settles a pixel taller or shorter (a font arriving, a wrapped id) moves where the whole rows end, though the fixed box around it does not resize.
    for (const row of box.querySelectorAll('tbody [data-slot="table-row"]')) observer.observe(row)
    if (box.parentElement !== null) observer.observe(box.parentElement)
    return () => observer.disconnect()
  })
  return {
    ref,
    fit: snapped.fit === undefined ? undefined : Math.max(MIN_BODY, snapped.fit),
    cards: snapped.cards,
    measured: snapped.measured,
    fills: snapped.fills,
  }
}

/**
 * The body box of `bodyInset="none"`. The box itself runs past the inset's padding (`-mx` on its frame), and
 * here the edge cells, the phone rows, the pager and the table toolbar take that padding back, so their text
 * stays on the title's edge. A tier in `table.css` that forces a cell's padding still wins (the phone rows).
 */
const FLUSH_BODY =
  '[--basalt-table-row-inset:var(--basalt-card-region-x)] [&_:is(th,td):first-child]:pl-(--basalt-card-region-x) [&_:is(th,td):last-child]:pr-(--basalt-card-region-x) [&_[data-message]>div]:-ms-(--basalt-card-region-x) [&_[data-slot=table-pager]]:px-(--basalt-card-region-x) [&_[data-slot=table-rows-shown]]:px-(--basalt-card-region-x) [&_[data-slot=table-toolbar]]:px-(--basalt-card-region-x)'

/** The body box's own insets: room for the focus ring of the pager and the toolbar. */
const INSET_BODY = '[&_[data-slot=table-pager]]:px-1 [&_[data-slot=table-toolbar]]:px-1'

/** Calls the body as a component, so a throw lands in the boundary and not in the panel. */
function ArmBody({ body, height }: { body: DataPanelProps['body']; height: number }): ReactNode {
  return body({ height, phase: 'ready' })
}

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

/**
 * The loading shape. In a panel as narrow as a phone (`@max-regular`) the rows are cards that share
 * the box, as tall as a card; a container query lays that out, so the server HTML and the first client
 * render are one picture.
 */
function PanelSkeleton({
  size,
  flush,
}: {
  size: DataPanelProps['bodySize']
  /** The box runs to the panel's edges; the bars keep the inset. */
  flush: boolean
}): ReactElement {
  const inset = flush && 'px-(--basalt-card-region-x)'
  if ('rows' in size) {
    return (
      <div aria-hidden="true" className={cn('flex h-full flex-col gap-2 overflow-clip', inset)}>
        {Array.from({ length: Math.max(0, Math.round(size.rows)) }, (_, i) => (
          <div
            key={i}
            className={cn(
              BAR,
              // The bars share the box: with their gaps, `rows` full bars are taller than `rows` rows.
              'h-8 min-h-0 @max-regular:h-auto @max-regular:min-h-8 @max-regular:flex-1',
            )}
          />
        ))}
      </div>
    )
  }
  return (
    <div aria-hidden="true" className={cn('h-full', inset)}>
      <div className={cn(BAR, 'h-full')} />
    </div>
  )
}

/**
 * The frame for a body that is not a chart: the same header and phase handling as the other cards,
 * around a table, a list or a board. A `DataTable` body runs to the panel's side edges with `bodyInset="none"`. The body is one box slot at the height the required `bodySize`
 * declares, so a loading, empty or error panel is as tall as a ready one unless a table's message needs more room; in a grid row the panel
 * takes the row's height and the box grows past that floor, so the cards of a row end level and a
 * table shows the whole rows the taller box holds; a body shorter than the box (fewer rows than it
 * holds) takes the height of its rows, and in a stretched grid row it fills the box, its rows sharing the extra height,
 * so no band is left under its last row (a body that is no table keeps its own height and the extra sits below it). The body is called in `ready` and `stale`; in `empty` and `error` it is called too, so a table in it
 * keeps its column header row and draws the arm under it (a body that draws no table stays hidden
 * there and the panel draws its own arm). A `rows` count is table rows at the table's row height
 * (`--basalt-row-h`, the head row included), so the box is `rows` x that height: declare N data rows
 * as `rows: N + 1`, and the desktop box holds the head row and all N with no blank row; a table with
 * fewer rows than that takes the height of its rows once measured (the desktop box keeps the declared
 * height until then), so no blank row is left under the last, or the whole stretched box when a grid row grew the panel; a table
 * with more rows than the box shows whole rows, cut after the last that fits. A table with its own pager is
 * never cut: the box shows its whole page and ends under the pager, so `bodySize` does not bound it (a page
 * size of 50 is 50 rows tall, and a Load more table grows with each batch). A table with a footer row is not
 * cut either: the box shows every row and ends under the footer (a long `height="fill"` table keeps the
 * declared box and scrolls). Where the table folds to phone
 * cards the rows are taller than a table row (66 px, 74 px with a Details door), so the box is as tall as
 * the N data rows and a shorter list ends at its last row: every row is whole at 390 px. A loading
 * frame has no cards to measure: until a list has been measured it gives each data row one row (74 px, or `bodySize.cardHeight`),
 * then the height it had; the panel never runs the body in loading, so it cannot see that a table is `phone: 'columns'`: such a
 * table keeps its rows at 390 px, and its caller passes `bodySize.cardHeight` as that row (33 at the default density), or the
 * loading frame runs one 74 px row per row. A table body with `height="fill"`
 * takes the box's height and scrolls inside it, so a key step or a pin brings its joined row into view; a
 * hover only highlights it. The box clips with `overflow: clip`, never `hidden`, so a table head that sticks to the page keeps sticking.
 * Context menu: with a `menu`, a right click, a long press or Shift+F10 on the card lists it.
 * Type scale: three text sizes, 12 px (`text-xs`: a strip label, a tile note, the legend, a footer label), 13 px
 * (`text-sm`: the body, the table, a tab, a pane title) and 15 px (`text-md`: the title and a footer value), and one
 * figure size, 18 px (`text-lg`: a strip stat, a tile count). A pane's chart text is the chart's own scale. The
 * toolbar's and the pager's controls keep the control radius (8 px) on the 10 px inset: a control is held to the
 * radius scale, never stepped against the surface it sits on (rubric Craft 1). `shot detect` holds a frame to three
 * text sizes and two figure sizes (rubric Craft 2).
 * Chart over the body: `chart` puts a short chart (72 px by default) at the top of the body column, in the panel's phase and
 * outside the body box, so the panel is the chart's height plus the body's and a bare table body still sizes itself with no
 * `bodySize` arithmetic for the chart. `footerEnterDelay` makes the footer arrive on the rows' clock (ms after the data shows).
 * Floor and strip: the body box is never shorter than 96 px (`MIN_BODY`, the height the empty and error arms are laid out for), so a card
 * whose body is one line of names is no DataPanel: build it from `Card` (`flush`), `CardBand` and `Inset`. A
 * `strip` takes one row of cells from the `regular` container class up and two columns below it, so in a card
 * narrower than that (350 px) three stats wrap as two and one: give a narrow card an even count, or none.
 *
 * @useWhen a page needs the card frame around a table, a row list or a board, with a header, controls and a legend
 * @neverWhen the body is a chart (use a chart card) or a single figure (use a stat card or a stat cell)
 * @instead ChartCard, StatCard, StatCell
 *
 * @example
 * <DataPanel
 *   title="Open pull requests"
 *   subtitle="by age"
 *   phase={query}
 *   empty={{ cause: 'Nothing open' }}
 *   bodySize={{ rows: 6 }}
 *   body={(box) => <PullTable rows={rows} height={box.height} />}
 * />
 */
export function DataPanel(props: DataPanelProps): ReactElement {
  const { title, controls, toolbar, legend, tiles, tabs, strip, pane, footer, chart } = props
  const { phase, empty, bodySize, body, legendAt = 'head' } = props
  const flush = props.bodyInset === 'none'
  const bodyId = useId()
  const depth = useContext(FrameDepthContext)
  if (controls !== undefined && controls.count > MAX_INLINE_CONTROLS) {
    warnOnce(
      'controls',
      `DataPanel "${title}" has ${controls.count} inline controls (over ${MAX_INLINE_CONTROLS}). Move the filters to the toolbar.`,
    )
  }
  if (depth >= MAX_DEPTH) {
    warnOnce(
      'depth',
      `DataPanel "${title}" sits ${depth} frames deep (over ${MAX_DEPTH}). Lay the frames out side by side instead of nesting them.`,
    )
  }
  const rootRef = useRef<HTMLDivElement | null>(null)
  const rowPx = useRowPx(rootRef, 'rows' in bodySize)
  const declared = bodyHeightOf(bodySize, rowPx)
  const { ref: insetRef, fit, measured, fills } = useWholeRows(bodySize, declared)
  // A measured list takes the height its whole rows or cards fill (`fit`), else the declared height.
  const boxHeight = fit ?? declared
  const [claims, setClaims] = useState(0)
  // oxlint-disable-next-line react/hook-use-state -- the lazy initialiser holds one stable function for the context; there is no setter to name
  const [claim] = useState(() => (): (() => void) => {
    setClaims((n) => n + 1)
    return () => setClaims((n) => n - 1)
  })
  const resolved = resolveFrame({ phase: props.phase, empty }, 'DataPanel')
  // Before a list is ever measured, a phone's loading frame (a panel under `@regular`) gives each data
  // row the tallest card, so it never ends shorter than the loaded list, and every phase holds that height
  // until a table has been measured (the phases of one panel stay one height). A CSS floor on the frame,
  // not a measured width: the server render and the browser draw the same height.
  const cardsFloor = 'rows' in bodySize && !measured
  const regionPhase = regionPhaseOf(resolved)
  const hasRegions =
    tiles !== undefined || tabs !== undefined || strip !== undefined || toolbar !== undefined
  const legendRow =
    legend !== undefined && legend.length > 0 ? (
      <FrameLegend entries={legend} phase={regionPhase} inline={legendAt === 'foot'} />
    ) : undefined
  const arm = resolved.tag === 'empty' || resolved.tag === 'error' ? resolved : undefined
  const claimed = arm !== undefined && claims > 0
  return (
    <div
      ref={rootRef}
      data-slot="data-panel"
      className="@container h-full min-w-0"
      style={
        cardsFloor
          ? ({
              '--panel-cards': `${dataRowsOf(bodySize) * cardHeightOf(bodySize)}px`,
            } as CSSProperties)
          : undefined
      }
    >
      <Card flush className="h-full">
        <FrameHeadBand
          slot="data-panel"
          title={title}
          subtitle={props.subtitle}
          icon={props.icon}
          info={props.info}
          headingLevel={props.headingLevel}
          badge={props.badge}
          actions={props.actions}
          controls={controls}
          menu={props.menu}
          contextMenu={props.contextMenu}
          kept={keptOf(resolved)}
        />
        {legendAt === 'head' && legendRow}
        <Inset ref={insetRef} className="flex grow flex-col">
          {hasRegions && (
            <div className="-mx-(--basalt-card-region-x) -mt-3 mb-3 flex flex-col">
              {tiles !== undefined && (
                <div className="border-b border-border">
                  <FrameTilesRow tiles={tiles} phase={regionPhase} />
                </div>
              )}
              {tabs !== undefined && (
                <div className="border-b border-border">
                  <FrameTabsRow tabs={tabs} phase={regionPhase} controls={bodyId} />
                </div>
              )}
              {strip !== undefined && (
                <div className="border-b border-border">
                  <FrameStripRow stats={strip} phase={regionPhase} />
                </div>
              )}
              {toolbar !== undefined && (
                <div
                  data-slot="data-panel-toolbar"
                  className="flex flex-wrap items-center gap-2 border-b border-border px-(--basalt-card-region-x) py-2"
                >
                  {toolbar.render()}
                </div>
              )}
            </div>
          )}
          <div
            id={bodyId}
            data-slot={pane === undefined ? undefined : 'data-panel-split'}
            className={cn(
              'flex min-w-0 grow flex-col',
              pane !== undefined &&
                '@wide:grid @wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @wide:gap-x-(--basalt-card-region-x)',
            )}
          >
            <div
              className={cn(
                'flex min-w-0 grow flex-col',
                // A box that grows to a table's message (`has-data-message`) drops its own floor, so the table keeps it.
                cardsFloor &&
                  '@max-regular:[&_[data-slot=table-root]:has([data-message])]:min-h-(--panel-cards)',
              )}
            >
              {chart !== undefined && <HeadChart chart={chart} state={{ phase, empty }} />}
              <HostTitleContext.Provider value={title}>
                <FrameDepthContext.Provider value={depth + 1}>
                  {!claimed && (
                    <CardPhase
                      phase={phase}
                      empty={empty}
                      staleLine={keptOf(resolved) === undefined ? 'corner' : 'body'}
                      height={boxHeight}
                      style={
                        fit === undefined && 'rows' in bodySize
                          ? { height: rowsHeightCss(bodySize.rows) }
                          : undefined
                      }
                      className={cn(
                        'grow has-data-message:min-h-max',
                        fit === undefined && 'rows' in bodySize && 'min-h-24',
                        cardsFloor && '@max-regular:min-h-(--panel-cards)',
                        flush && '-mx-(--basalt-card-region-x)',
                      )}
                      skeleton={<PanelSkeleton size={bodySize} flush={flush} />}
                    >
                      {(box) => (
                        <div
                          data-slot="data-panel-rows"
                          data-body-inset={flush ? 'none' : undefined}
                          className={cn(
                            'h-full overflow-clip has-data-message:min-h-max [&_[data-slot=table-toolbar]]:pt-1 [&[data-fill]_[data-slot=table-root]]:h-full [&[data-fill]_[data-slot=table-scroller]]:h-full [&[data-fill]_table]:h-full',
                            flush ? FLUSH_BODY : INSET_BODY,
                          )}
                          style={fit === undefined || fills ? undefined : { height: fit }}
                        >
                          {body(box)}
                        </div>
                      )}
                    </CardPhase>
                  )}
                  {arm !== undefined && (
                    // A table in the body draws the arm itself under its column header row (claim); the
                    // body is no table when nothing claims, and stays hidden behind the frame's own arm.
                    <div
                      hidden={!claimed}
                      data-slot={claimed ? 'card-phase' : undefined}
                      data-phase={claimed ? arm.tag : undefined}
                      data-body-inset={flush ? 'none' : undefined}
                      style={claimed ? { height: boxHeight } : undefined}
                      className={cn(
                        'relative min-w-0 shrink-0 overflow-clip has-data-message:min-h-max',
                        cardsFloor && '@max-regular:min-h-(--panel-cards)',
                        flush && ['-mx-(--basalt-card-region-x)', FLUSH_BODY],
                      )}
                    >
                      <FrameArmContext.Provider value={{ arm, height: boxHeight, claim }}>
                        <PhaseBoundary fallback={() => null}>
                          <ArmBody body={body} height={boxHeight} />
                        </PhaseBoundary>
                      </FrameArmContext.Provider>
                    </div>
                  )}
                </FrameDepthContext.Provider>
              </HostTitleContext.Provider>
            </div>
            {pane !== undefined && (
              <Pane pane={pane} state={{ phase, empty }} phase={regionPhase} />
            )}
          </div>
        </Inset>
        <FrameFooterRow
          // a footer on a clock restarts it when the data arrives, so it never names the outcome before the rows do
          key={props.footerEnterDelay === undefined || !resolved.body ? 'at-once' : 'on-data'}
          slot="data-panel"
          enter={resolved.body ? enterOf(props.footerEnterDelay) : undefined}
          footer={footer}
          phase={regionPhase}
          legend={legendAt === 'foot' ? legendRow : undefined}
        />
      </Card>
    </div>
  )
}
