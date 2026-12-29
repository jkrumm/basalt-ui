import { useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { Action } from '../../core/action'
import { cn } from '../../core/cn'
import { AppLink } from '../../core/link'
import { FigureRow } from '../../core/frame-figure'
import { FrameHeadBand } from '../../core/frame-head'
import {
  factsIn,
  FrameFooterRow,
  FrameStripRow,
  FrameTabsRow,
  isDashed,
  regionPhaseOf,
} from '../../core/frame-regions'
import { charts as chartsMessages } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { keptOf, resolveFrame } from '../../core/phase'
import type { Fact, FootFacts, FrameFooter, ResolvedPhase } from '../../core/phase'
import type { Box, BoxSlot } from '../../core/ports'
import { CardHiddenContext, ChartCardContext } from '../card-context'
import { downloadCsv } from '../csv'
import { isolatedKeys, toggledKeys } from '../legend'
import type { ChartCardProps, ChartFigure } from '../contract'
import { INITIAL_WIDTH, ServerFrameContext } from '../sizing'
import type { ServerFrame } from '../sizing'
import { PhaseBox, Slot, SlotBoundary, SURFACE } from './chart-card-frame'
import { ChartPanes, panesFloorPx } from './chart-panes'
import { Legend } from './legend'

/**
 * The chart box height, a CSS class by the card's own width, so the server HTML, the first paint
 * and the hydrated page agree. `auto` is half the width between 192 and 420 px (the floor keeps a plot, an x axis and a legend row at 390), `tall` is
 * half the width between 288 and 420 px (the same as `auto` from a 576 px card up, a plot of about 225 px at 390), `short` is
 * 160, and
 * `fill` takes the card's remainder inside a card that fills its parent. Every phase draws inside
 * the same box, so a loading, empty or error card is exactly as tall as a ready one. The card takes
 * its grid cell's height, so a stretched row grows the box past its `auto`, `tall` or `short` floor;
 * the server picture ({@link SERVER_FRAME}) is drawn at the floor, since a row's height is the page's.
 */
export const BOX = {
  auto: 'h-[clamp(12rem,50cqw,26.25rem)] shrink-0 grow',
  tall: 'h-[clamp(18rem,50cqw,26.25rem)] shrink-0 grow',
  short: 'h-40 shrink-0 grow',
  fill: 'min-h-40 flex-1',
} as const

/** The card's `--basalt-card-edge` from the regular class up: 1rem at the default root size. */
const CARD_EDGE_PX = 16
const halfWidth = (floor: number): number => Math.min(420, Math.max(floor, INITIAL_WIDTH / 2))
/** The gap between the figure column and the chart box of a side card, px (`gap-x-4`). */
const SIDE_GAP_PX = 16
/** The chart box's share of a side card's row: the figure takes 2 parts, the chart 3. */
const SIDE_CHART_SHARE = 3 / 5

/**
 * The box of a card {@link INITIAL_WIDTH} wide, the frame its chart's server picture is drawn for:
 * the card's width less its two edges, and {@link BOX}'s height at that card width. A `fill` box is
 * the card's remainder, which only the page's layout knows.
 */
export const SERVER_FRAME: Record<keyof typeof BOX, ServerFrame> = {
  auto: { width: INITIAL_WIDTH - 2 * CARD_EDGE_PX, height: halfWidth(192) },
  tall: { width: INITIAL_WIDTH - 2 * CARD_EDGE_PX, height: halfWidth(288) },
  short: { width: INITIAL_WIDTH - 2 * CARD_EDGE_PX, height: 160 },
  fill: { width: INITIAL_WIDTH - 2 * CARD_EDGE_PX },
}

/** The slots a ready frame declared, without their values: what a loading, empty or failed frame holds. */
type DeclaredSlots = { figure: ChartFigure | undefined; footer: FrameFooter | undefined }

const isFacts = (footer: FrameFooter | undefined): footer is FootFacts => Array.isArray(footer)

const factsOf = (facts: FrameFooter | undefined): Fact[] => (isFacts(facts) ? factsIn(facts) : [])

function declaredSlots({
  figure,
  footer,
}: Pick<ChartCardProps, 'figure' | 'footer'>): DeclaredSlots {
  const labels = factsOf(footer).map((fact): Fact => ({ label: fact.label, value: '' }))
  return {
    figure:
      figure === undefined
        ? undefined
        : {
            value: null,
            ...(figure.period !== undefined && { period: figure.period }),
            ...(figure.periodMono === true && { periodMono: true }),
            ...(figure.label !== undefined && { label: figure.label }),
            ...(figure.facts !== undefined && { facts: figure.facts }),
          },
    footer: isFacts(footer)
      ? labels.length === 0
        ? undefined
        : (labels as unknown as FootFacts)
      : footer === undefined
        ? undefined
        : {
            line: '',
            ...(footer.end !== undefined && { end: { label: footer.end.label, value: '' } }),
          },
  }
}

/** The label at the end of a line footer; facts have none. */
const endLabelOf = (footer: FrameFooter | undefined): string | undefined =>
  footer === undefined || isFacts(footer) ? undefined : footer.end?.label

const sameSlots = (a: DeclaredSlots | undefined, b: DeclaredSlots): boolean =>
  a !== undefined &&
  (a.figure === undefined) === (b.figure === undefined) &&
  a.figure?.period === b.figure?.period &&
  a.figure?.periodMono === b.figure?.periodMono &&
  a.figure?.label === b.figure?.label &&
  (a.figure?.facts === undefined) === (b.figure?.facts === undefined) &&
  (a.footer === undefined) === (b.footer === undefined) &&
  isFacts(a.footer) === isFacts(b.footer) &&
  endLabelOf(a.footer) === endLabelOf(b.footer) &&
  factsOf(a.footer)
    .map((f) => f.label)
    .join('\n') ===
    factsOf(b.footer)
      .map((f) => f.label)
      .join('\n')

/**
 * The figure a loading, empty or failed frame draws. A page that fills its `figure` only when ready
 * declares no `period` in these frames, yet the ready frame's period takes a line of its own below
 * `regular`: a card that was ready holds the period it had, a card that mounts in these frames holds
 * the one line a period takes, so the frame ends at the height the ready frame will have. A period
 * that wraps to more lines is held only when the page declares its text (`PeriodHold`).
 */
function withPeriodHold(
  figure: ChartFigure | undefined,
  held: DeclaredSlots | undefined,
): ChartFigure | undefined {
  if (figure === undefined || figure.period !== undefined) return figure
  const kept = held === undefined ? '' : held.figure?.period
  if (kept === undefined) return figure
  return {
    ...figure,
    period: kept,
    ...(held?.figure?.periodMono === true && { periodMono: true }),
  }
}

const EXPAND_GLYPH = 'M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9'

/**
 * The expand button and its dialog: the same chart slot, called again in a native `dialog` at the
 * window's height (charts reach no Base UI; the browser owns the focus trap, Escape and the return of
 * focus). It is live only while the card can draw its chart; a slot that throws there fails there.
 */
function ChartExpand({
  title,
  chart,
  phase,
}: {
  title: string | undefined
  chart: BoxSlot | undefined
  phase: 'ready' | 'stale' | undefined
}): ReactElement {
  const t = useMessages(chartsMessages, common)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const label = t('charts.expand', title ?? '')
  return (
    <>
      <button
        type="button"
        data-slot="chart-expand"
        aria-label={label}
        title={label}
        disabled={phase === undefined || chart === undefined}
        onClick={() => {
          setOpen(true)
          dialog.current?.showModal()
        }}
        className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-ctrl border-0 bg-secondary p-0 text-muted-foreground shadow-raised hover:text-foreground focus-ring forced-colors:border forced-colors:border-current after:absolute after:inset-0 pointer-coarse:after:-inset-2 disabled:pointer-events-none disabled:opacity-50"
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
          <path
            d={EXPAND_GLYPH}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <dialog
        ref={dialog}
        data-slot="chart-expand-dialog"
        data-surface="card"
        aria-label={title}
        onClose={() => setOpen(false)}
        className="m-auto w-[min(72rem,calc(100vw-2rem))] max-w-none rounded-card border-0 bg-card-face p-0 text-foreground shadow-overlay backdrop:bg-foreground/40"
      >
        <div className="@container flex h-[min(48rem,calc(100dvh-4rem))] flex-col">
          <div className="flex items-center gap-2 px-(--basalt-card-edge) pt-3 pb-2 [--basalt-card-edge:1rem]">
            <p className="m-0 min-w-0 flex-1 truncate text-md font-semibold tracking-tight">
              {title}
            </p>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="relative inline-flex h-7 shrink-0 items-center rounded-ctrl border-0 bg-secondary px-2.5 text-xs font-medium text-foreground shadow-raised hover:bg-accent focus-ring"
            >
              {t('common.close')}
            </button>
          </div>
          <div className="mx-1 mb-1 flex min-h-0 flex-1 flex-col rounded-inset bg-inset p-3 [&>[data-basalt-chart]]:h-full">
            {open && chart !== undefined && phase !== undefined && (
              <SlotBoundary title={title}>
                <Slot chart={chart} phase={phase} />
              </SlotBoundary>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}

/**
 * The frame every chart sits in: a header (icon, title, definition glyph, subtitle, controls, menu),
 * an inset holding the headline figure with its delta, period and verdict over the chart box, and an
 * optional footer of at most two facts. It owns the box and the phase: `chart` is a box slot called
 * only in `ready` and `stale`, in a clipping box the card sizes (its `height`, grown to a stretched
 * grid row), so a taller chart cannot move the card and a loading, empty or error card is as tall as
 * a ready one. With `phase="loading"` and no `chart` it is
 * a Suspense fallback that draws the same rows. A kind draws its own legend, in the server HTML; marks
 * a page draws through the seam take theirs from `legend`, a row between the figure and the box that
 * is drawn in every phase, so loading does not move the box.
 * Context menu: with a `menu`, a right click, a long press or Shift+F10 on the card lists it. Marks
 * have no menu of their own.
 * Type scale: three text sizes, 12 px (`text-xs`: the readout, the legend, the unit, a strip label, a footer
 * label), 13 px (`text-sm`: the figure label, a tab, a phase line) and 15 px (`text-md`: the title and a footer
 * value), and two figure sizes, 30 px (`text-display`: the figure; 18 px below `regular` for a long one) and 18 px
 * (`text-lg`: a strip stat). Ticks and labels in the plot are the chart's own scale. `shot detect` holds a frame
 * to three text sizes and two figure sizes (rubric Craft 2).
 *
 * `height` sets the chart box by the card's own width, a container-class rule, so the server HTML, the
 * first paint and the hydrated page agree: `auto` (default) is half the width between 192 and 420 px,
 * `tall` the same with a 288 px floor (the chart that answers the page, whose axis needs the height
 * at 390), `short` is 160 px, `fill` is the card's remainder and the card takes its parent's height. The slot
 * always receives `height: 'fill'`, so the chart takes the box and never states its own. In a grid row
 * the card takes the row's height and its box grows past that floor, so cards of one row end at one
 * height; outside a stretching row the card keeps the box's own height.
 *
 * The phase: `ready` shows the chart; `loading` a plot skeleton with bars in the figure row; `stale`
 * the chart and an `Updating` line (`Could not refresh` after a failed refetch); `error` the error arm
 * with Retry (none for a 403) under a dashed figure row and footer, where a throwing slot lands too; `empty` the cause and its action, with
 * Clear filters when `filtered`. Frames given one `retry` function (one query result, one `Phase`) draw Retry once, on the first
 * frame to mount; the others show their message and say where it is. `empty` wins over `ready` and `stale` once the query settled, and
 * `loading` wins over everything. The phase prints on the card and the box as `data-phase`.
 *
 * A `legend` of two or more entries toggles the series of the chart in the box with the same `key`
 * (from the plot, the tooltip and the scale); a double click or a modifier click isolates one. The
 * figure's period is one line that never wraps, held below `regular` even while empty, so a period
 * that follows focus changes text, never the height under the pointer.
 *
 * `panes` in place of `chart` stacks charts on one x in the box: each pane takes its share by `weight`
 * (default 1) above a 160 px floor (the `short` box), 4 px apart, and its slot is called with
 * `height: 'fill'`, so no pane states a pixel height at any width. The box grows to hold every floor
 * (five panes take 816 px at any width), so a page never wraps the card in a floor of its own. One cursor group, one `y.gutter` and `x.ticks: []` on every pane
 * but the bottom stay the page's (the two-pane recipe). A `RangeNavigator` pane is the exception to the
 * shares: a slim strip under a plot that takes the rest of the box, so the page passes no `weight`.
 *
 * `layout: 'side'` puts the figure left of the chart from the card's `regular` class up (two parts to
 * three, the figure column its own container, so its readout takes its own line); narrower it stacks.
 * `href` makes the card a link: one stretched target under the plot, the legend, the tabs and the head.
 *
 * `bleed` runs the plot to the card's edges: the chart box leaves the inset's side padding and the inset
 * drops its gutter and rounded sides to stay one surface under it; the figure, the legend and the footer keep the card's edge.
 *
 * A series with `failed: true` keeps its legend entry, which reads `unavailable`, draws nothing in the
 * plot and leaves the phase on `ready`; the word is the message `common.unavailable`, which an app
 * overrides through the provider's `messages`. The tooltip is the engine's, placed inside the card.
 *
 * @useWhen a metric needs a chart with a title, a headline figure, controls or a footer around it
 * @neverWhen the content is a table, a list or a board (use a data panel) or a lone figure (use a stat card)
 * @instead DataPanel, StatCard
 *
 * @example
 * <ChartCard
 *   title="Requests"
 *   subtitle="last 30 days"
 *   figure={{ value: 12840, delta: { value: '+8%', polarity: 'up-good' }, period: 'vs prior' }}
 *   phase={query}
 *   chart={(box) => <Lines height={box.height} label="Requests per day" data={rows} x={x} series={series} />}
 * />
 */
export function ChartCard(props: ChartCardProps): ReactElement {
  const {
    figure,
    legend,
    footer,
    controls,
    menu,
    contextMenu,
    height = 'auto',
    panes,
    bleed = false,
    flat = false,
    actions,
    tabs,
    strip,
    legendAt = 'head',
    expand = false,
    csv,
    layout = 'stack',
    href,
  } = props
  const side = layout === 'side'
  const t = useMessages(chartsMessages, common)
  const chart =
    panes === undefined
      ? props.chart
      : (box: Box): ReactNode => (
          <ChartPanes box={box} panes={panes} range={props.panes && props.range} />
        )
  const { phase } = props
  const phased = phase !== undefined
  // A query phase measures emptiness itself: `empty` applies only when its settled `data` is empty.
  const resolved = resolveFrame({ phase, empty: props.empty }, 'ChartCard')
  // A Suspense fallback has no chart to call, so it can only be loading.
  const effective: ResolvedPhase = chart === undefined ? { tag: 'loading', body: false } : resolved
  // The slots the ready frame declared, held for the frames that follow it (a refetch that loads,
  // an empty or failed result): a page fills none of them before ready, and the card keeps their height.
  const declared = declaredSlots(props)
  const [held, setHeld] = useState<DeclaredSlots | undefined>(undefined)
  if (effective.body && !sameSlots(held, declared)) setHeld(declared)
  const ready = effective.body
  // A ready figure holds the period's line even without a period, as a loading one does: a period
  // that only a hover fills (a focus readout) would otherwise open the line under the pointer, push
  // the plot away from it, clear the focus and close again. From `regular` up the empty box is inline
  // and takes no height; below it, one line.
  const shownFigure = ready
    ? figure !== undefined && figure.period === undefined
      ? { ...figure, period: '' }
      : figure
    : withPeriodHold(figure ?? held?.figure, held)
  const shownFooter = footer ?? (ready ? undefined : held?.footer)
  // Two or more entries toggle the series of the chart in the box, as a chart's own legend does.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  const regionPhase = regionPhaseOf(effective)
  const dashed = isDashed(regionPhase)
  const entries = (legend ?? []).map((entry) =>
    dashed && entry.value !== undefined ? { ...entry, value: '–' } : entry,
  )
  const interactive = entries.length >= 2
  const legendKeys = entries.map((e) => e.key)
  const legendRow =
    entries.length === 0 ? null : (
      <Legend
        entries={entries}
        hidden={hidden}
        {...(interactive && {
          onToggle: (key: string) => setHidden((prev) => toggledKeys(prev, key)),
          onIsolate: (key: string) => setHidden((prev) => isolatedKeys(prev, key, legendKeys)),
        })}
      />
    )
  // The CSV entry joins the card's menu; it is live only while the card draws its data.
  const csvEntry: Action | undefined =
    csv === undefined
      ? undefined
      : {
          id: 'chart-csv',
          label: t('charts.csv'),
          enabled: () => effective.body,
          run: () => downloadCsv(csv),
        }
  const menuWith: readonly Action[] | undefined =
    csvEntry === undefined ? menu : [...(menu ?? []), csvEntry]
  const figureBlock = (
    <>
      {shownFigure !== undefined && (
        <FigureRow
          figure={shownFigure}
          loading={effective.tag === 'loading'}
          failed={effective.tag === 'error'}
          blank={dashed}
        />
      )}
      {legendAt === 'head' && legendRow !== null && (
        <div
          data-slot="chart-legend"
          className={cn(
            'shrink-0',
            shownFigure !== undefined && 'mt-2',
            href !== undefined && 'relative z-2',
          )}
        >
          {legendRow}
        </div>
      )}
    </>
  )
  const lead = shownFigure !== undefined || (legendAt === 'head' && legendRow !== null)
  const boxBlock = (
    <ServerFrameContext
      value={
        side
          ? {
              ...SERVER_FRAME[height],
              width: Math.round(
                (INITIAL_WIDTH - 2 * CARD_EDGE_PX - SIDE_GAP_PX) * SIDE_CHART_SHARE,
              ),
            }
          : bleed
            ? { ...SERVER_FRAME[height], width: INITIAL_WIDTH }
            : SERVER_FRAME[height]
      }
    >
      <PhaseBox
        title={props.title}
        resolved={effective}
        phased={phased}
        chart={chart}
        className={cn(
          lead && (side ? 'mt-2 @regular:mt-0' : 'mt-2'),
          BOX[height],
          bleed &&
            !side &&
            '-mx-(--basalt-card-edge) [--basalt-chart-legend-inset:var(--basalt-card-edge)]',
          // Over a linked card the plot keeps its own pointer: hover, focus and the tooltip.
          href !== undefined && 'z-2',
        )}
        minHeight={panes === undefined ? undefined : `${panesFloorPx(panes.length) / 16}rem`}
      />
    </ServerFrameContext>
  )
  return (
    <ChartCardContext value={true}>
      <CardHiddenContext value={hidden}>
        <div
          data-slot="chart-card"
          data-height={height}
          // A card's text follows the page's focus (a readout, a pill) and reflows under it; the browser would answer by scrolling the page to keep that text where it was, so no node in a card anchors the scrollport.
          className="@container h-full min-w-0 [overflow-anchor:none] in-[.basalt-prose]:mt-(--basalt-rhythm-2)"
        >
          <div
            data-slot="card"
            data-surface="card"
            data-phase={phased || effective.tag !== 'ready' ? effective.tag : undefined}
            className={cn(SURFACE, 'relative isolate h-full')}
          >
            {href !== undefined && props.title !== undefined && (
              <AppLink
                data-slot="chart-target"
                href={href}
                aria-label={props.title}
                className="absolute inset-0 z-1 rounded-card border-0 bg-transparent p-0 focus-ring focus-visible:-outline-offset-2"
              />
            )}
            <FrameHeadBand
              slot="chart"
              raised={href !== undefined}
              title={props.title}
              subtitle={props.subtitle}
              icon={props.icon}
              info={props.info}
              headingLevel={props.headingLevel}
              badge={props.badge}
              actions={actions}
              controls={controls}
              menu={menuWith}
              contextMenu={contextMenu}
              kept={keptOf(effective)}
              tools={
                expand ? (
                  <ChartExpand
                    title={props.title}
                    chart={chart}
                    phase={
                      effective.body ? (effective.tag === 'stale' ? 'stale' : 'ready') : undefined
                    }
                  />
                ) : undefined
              }
            />
            <div
              data-slot="inset"
              data-surface={flat ? undefined : 'inset'}
              className={cn(
                'flex min-h-0 flex-col',
                flat
                  ? // One surface: the figure and the plot sit on the card, under its title.
                    'px-(--basalt-card-edge) pt-1 pb-(--basalt-card-edge)'
                  : 'bg-inset py-3 first:mt-(--basalt-card-gutter) last:mb-(--basalt-card-gutter)',
                // A bleeding plot runs under the inset's sides, so the inset keeps no gutter and no rounded sides.
                flat || bleed
                  ? 'px-(--basalt-card-edge)'
                  : 'mx-(--basalt-card-gutter) rounded-inset px-[calc(var(--basalt-card-edge)_-_var(--basalt-card-gutter))]',
                height === 'fill' ? 'flex-1' : 'grow',
                (flat || bleed) && '[--basalt-card-region-x:var(--basalt-card-edge)]',
              )}
            >
              {tabs !== undefined && (
                <div
                  className={cn(
                    '-mx-(--basalt-card-region-x) -mt-3 mb-3 border-b border-border',
                    href !== undefined && 'relative z-2',
                  )}
                >
                  <FrameTabsRow tabs={tabs} phase={regionPhase} />
                </div>
              )}
              {side ? (
                <div
                  data-slot="chart-side"
                  className="flex min-h-0 grow flex-col @regular:grid @regular:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @regular:gap-x-4"
                >
                  {/* The figure column is its own container: its readout takes the line under the value, as in a narrow card. */}
                  <div data-slot="chart-side-figure" className="@container flex min-w-0 flex-col">
                    {figureBlock}
                  </div>
                  {boxBlock}
                </div>
              ) : (
                <>
                  {figureBlock}
                  {boxBlock}
                </>
              )}
              {strip !== undefined && (
                <div className="-mx-(--basalt-card-region-x) mt-3 -mb-3 border-t border-border">
                  <FrameStripRow stats={strip} phase={regionPhase} />
                </div>
              )}
            </div>
            <FrameFooterRow
              slot="chart"
              footer={shownFooter}
              phase={regionPhase}
              legend={legendAt === 'foot' && legendRow !== null ? legendRow : undefined}
            />
          </div>
        </div>
      </CardHiddenContext>
    </ChartCardContext>
  )
}
