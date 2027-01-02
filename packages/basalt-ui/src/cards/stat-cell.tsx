import { useContext } from 'react'
import { ActionRunScope } from '../core/action-run'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { partPaint } from '../core/mark-tone'
import { AppLink } from '../core/link'
import { useFormat } from '../core/format'
import type { Format } from '../core/format'
import { TargetMenu } from '../core/card-menu'
import { useStandardActions } from '../core/use-standard-actions'
import { OfflineLine } from '../core/offline-line'
import { elementTarget } from '../core/standard-actions'
import { resolveFrame } from '../core/phase'
import type { Empty, ErrorKind, ResolvedPhase } from '../core/phase'
import { PhaseBoundary } from '../core/phase-boundary'
import { RetryElsewhere, useRetryRole } from '../core/retry-owner'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { cards } from '../core/messages/cards'
import type { Box, BoxSlot } from '../core/ports'
import { seriesInk } from '../core/series-ink'
import { DeltaBadge } from '../ui/badge'
import { InfoGlyph } from '../core/info-hint'
import { cardVariants } from '../ui/card'
import { Meter } from '../ui/meter'
import { Sparkline } from '../core/spark/sparkline'
import type { CardTarget, StatCellProps as ContractProps, StatRow } from './contract'
import { formatValue } from '../core/frame-figure'
import { StatusMark, useStaleText, wholeWords } from './stat-card-parts'
import {
  MAX_ROWS,
  StatGroupCollapsedContext,
  StatGroupContext,
  warnOnce,
} from './stat-group-shared'
import { ErrorDot } from '../core/error-dot'

/**
 * The contract's `StatCellProps`. `rows` is a readonly array, so a list the page maps from data
 * passes as it is; at most four draw, and a fifth warns in development.
 */
export type StatCellProps = ContractProps

/** The chart box: the one track a cell gives a trend. */
const CHART_HEIGHT = 28
/** A row's micro trend: inside the row's 20 px track, so a row with one is as tall as any other. */
const ROW_TREND_HEIGHT = 16

// One class string per track, written out so the scanner sees each. The figure's 4 px top padding keeps its text box (taller than its line at the display size) clear of the caption above. A track holds one fixed height
// whatever the phase, so a loading, empty or error cell is exactly as tall as a ready one, except where
// text wraps (a status with no room beside its figure, a solo cause, a long base label). The figure
// is the card hero's size from `@regular` and a step down in a narrow container, where two cells
// share a line.
const T_CAPTION = 'row-start-1 flex h-4 min-w-0 items-center gap-1'
// A tile wraps its caption and foot line: its tracks grow, and the group's subgrid keeps its neighbours level.
const T_CAPTION_WRAP = 'row-start-1 flex min-h-4 min-w-0 items-start gap-1'
const T_FIGURE = 'row-start-2 flex h-8 pt-1 min-w-0 items-center gap-2 @regular:h-9'
// A solo empty cause or an error cause may wrap to more lines than the figure track is tall: the track grows with it.
// The figure is never cut for its status. A status too wide for the room beside the figure wraps there in 14 px lines: two fit
// the track's own height and a longer one grows it; under 6rem of room it drops below the figure and the track grows. A word wider than the
// room breaks inside, so none leaves the cell. The figure keeps the first line's height, so it stays level with its neighbours'.
const T_FIGURE_STATUS =
  'row-start-2 flex min-h-8 pt-1 min-w-0 flex-wrap content-start items-center gap-x-2 @regular:min-h-9 [&>[data-slot=stat-status]]:min-w-0 [&>[data-slot=stat-status]]:max-w-max [&>[data-slot=stat-status]]:shrink [&>[data-slot=stat-status]]:grow [&>[data-slot=stat-status]]:basis-24 [&>[data-slot=stat-status]]:leading-3.5 [&>[data-slot=stat-status]]:wrap-anywhere [&>[data-slot=stat-status]>span[aria-hidden]]:shrink-0'
const T_FIGURE_WRAP = 'row-start-2 flex min-h-8 pt-1 min-w-0 items-center gap-2 @regular:min-h-9'
// The pill and its base label share a line while they fit; a base label too wide for the cell moves whole under the pill and the track grows with it.
const T_BASE = 'row-start-3 flex min-h-6 min-w-0 flex-wrap items-center gap-x-1.5'
const T_METER = 'row-start-4 mt-1 h-8.5 min-w-0 overflow-clip'
const T_CHART = 'row-start-5 mt-1 h-7 min-w-0 overflow-clip'
const T_ROWS = [
  'row-start-6 h-5 min-w-0',
  'row-start-7 h-5 min-w-0',
  'row-start-8 h-5 min-w-0',
  'row-start-9 h-5 min-w-0',
] as const
const T_FOOT = 'row-start-10 flex min-h-4 min-w-0 items-center'
/** The foot of a cell that draws nothing between figure and foot: it takes the delta line, at its height. */
const T_FOOT_ON_BASE = 'row-start-3 flex min-h-6 min-w-0 items-center'

/** Spans the meter, chart and row tracks (4 to 9): where `empty.cause` is read. */
const SPAN_BODY = 'col-start-1 row-start-4 row-end-10 flex min-w-0 items-center gap-2'

/**
 * A strip cell is ruled on its left and top. The strip's grid sits 1 px up and left of its card,
 * which clips the first column's left rule and the first line's top rule, so a rule only ever
 * divides two cells, whatever the line breaks.
 */
const STRIP_CELL =
  'row-span-10 grid-rows-subgrid border-t border-l border-border px-(--basalt-card-edge) py-3'

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

const ACTION =
  'relative z-1 inline-flex h-6 shrink-0 items-center rounded-ctrl border-0 bg-secondary px-2 text-xs font-medium text-foreground shadow-raised hover:bg-accent focus-ring pointer-coarse:min-h-11'

/**
 * How a meter in a cell prints its numbers when it names no `format` of its own: with the figure's
 * unit and as many fraction digits as the figure shows (two at most when the figure is no number), so
 * the meter never prints a raw float beside a rounded headline.
 */
const meterFormatOf = (
  value: StatCellProps['value'],
  unit: string | undefined,
  format: Format,
): ((v: number) => string) => {
  // The digits the figure shows, counted on the number: its text has the locale's decimal mark.
  const digits =
    typeof value === 'number' && Number.isFinite(value)
      ? (String(Math.round(value * 1000) / 1000).split('.')[1]?.length ?? 0)
      : undefined
  const options = { minimumFractionDigits: digits ?? 0, maximumFractionDigits: digits ?? 2 }
  return (v) =>
    unit === undefined ? format.number(v, options) : `${format.number(v, options)} ${unit}`
}

/** A figure that reads the meter's own value hides the meter's readout: that number is already on screen. */
const readoutOf = (value: StatCellProps['value'], meterValue: number | null): false | undefined => {
  if (meterValue === null) return undefined
  const figure = typeof value === 'number' ? value : value?.trim() ? Number(value) : undefined
  return figure === meterValue ? false : undefined
}

/** `readout: false` drops the readout; else a figure equal to the meter's value does, unless the meter has its own format. */
const readoutFor = (
  meter: NonNullable<StatCellProps['meter']>,
  value: StatCellProps['value'],
): false | undefined => {
  if (meter.readout === false) return false
  if (meter.format !== undefined) return undefined
  return readoutOf(value, meter.value)
}

const rowsOf = (rows: StatCellProps['rows']): StatRow[] => {
  const shown: StatRow[] = []
  for (const row of rows ?? []) if (row) shown.push(row)
  if (shown.length > MAX_ROWS) {
    warnOnce(
      'rows',
      `A StatCell holds ${shown.length} rows (over ${MAX_ROWS}). Only the first ${MAX_ROWS} draw: move the rest to a list or a table.`,
    )
  }
  return shown.slice(0, MAX_ROWS)
}

/**
 * One cell of a `StatGroup`, or a lone cell on its own tracks: a caption (icon, title, subtitle,
 * definition glyph), the figure with its verdict (wrapped beside it, or dropped under it where little room is left,
 * so the figure is never cut for it), the delta pill on the line under it beside the base
 * it names ("vs prior 7 days", from `delta.label`), then the meter, chart, rows and foot line it
 * declares. A row with `points` draws them as a micro trend between its label and its value, and a
 * cell with such a row takes a whole line of a group two tracks wide (a phone). A row's value too long for
 * the room beside its label is cut with an ellipsis, never the label for it. A row with `meter` draws
 * a bare `Meter` between its label and its value, one width in every row of the cell, so several rows
 * read on one scale; such a cell also takes a whole line of a group two tracks wide. A row with `part` draws
 * the key of that `Meter` part before its label, so the rows are the legend of a parts meter in the cell.
 * Inside a group its tracks are shared with its neighbours; a track a cell does
 * not declare is left empty, and one nobody declares collapses. A cell with a `sub` and no `delta`,
 * `meter`, `chart` or `rows` draws it on the delta line, so no empty line sits above it. It owns its height at every phase
 * (only a status past two lines beside its figure, or dropped under it, makes the ready cell taller) and its loading skeleton draws the
 * declared shape; `chart` is called only in `ready` and `stale`,
 * in a 28 px box. In a `tiles` group the title, subtitle and foot line wrap instead of being cut, and
 * the group's shared tracks grow with the longest. A tile's labels wrap between words first: a word is
 * hyphenated only when it does not fit on a line by itself.
 * Context menu: a cell with `href` or `onClick` lists Open and Copy value, and one with `href` Open
 * in new tab and Copy link as well.
 *
 * `empty` follows the one rule of every frame (`settledEmpty`): with a query as `phase`, `empty.when(data)`
 * decides; else a `filtered` empty holds; else array data is empty at length 0, so for array data it is
 * passed unconditionally; else the data is an object with no measure of its own, so the empty does not
 * hold, the cell draws its figure, and a development warning names the cell. With a `Phase` it applies
 * whenever it is set. A `meter` without a `format` prints with the cell's unit and
 * as many digits as its figure shows; without its own `format`, a figure equal to the meter's value
 * leaves the meter's readout out, and `readout: false` drops it on any figure.
 *
 * @useWhen a status bar or KPI row shows one figure with its subtitle, meter, trend and a few rows
 * @neverWhen the figure stands alone as a card (use a stat card) or the rows are the content (use a list)
 * @instead StatCard, RowList
 *
 * @example
 * <StatCell
 *   title="Recovery"
 *   subtitle="7 day"
 *   value={82}
 *   unit="%"
 *   status={{ tone: 'good', label: 'Optimal' }}
 *   meter={{ sentence: 'Recovery 82 of 100', value: 82, max: 100 }}
 *   rows={[{ label: 'HRV', value: '64 ms', points: hrv }, { label: 'Resting', value: '48 bpm' }]}
 *   phase={query}
 * />
 *
 * @example
 * // A machine: a name and three meters on one scale.
 * <StatCell
 *   title="mini"
 *   value="Up"
 *   rows={[
 *     { label: 'CPU', value: '34 %', meter: { sentence: 'CPU 34 %', value: 34, max: 100 } },
 *     { label: 'Memory', value: '71 %', meter: { sentence: 'Memory 71 %', value: 71, max: 100 } },
 *     {
 *       label: 'Disk',
 *       value: '92 %',
 *       meter: { sentence: 'Disk 92 %, nearly full', value: 92, max: 100, tone: 'bad' },
 *     },
 *   ]}
 * />
 */
export function StatCell(props: StatCellProps): ReactElement {
  const {
    title,
    icon: Icon,
    subtitle,
    info,
    value,
    unit,
    series,
    delta,
    status,
    sub,
    srText,
    meter,
  } = props
  const { chart } = props
  const { href, onClick, phase, empty, swatch, subMono } = props
  const variant = useContext(StatGroupContext)
  const collapsed = useContext(StatGroupCollapsedContext)
  const wraps = variant === 'tiles'
  // `hyphens-auto` follows the page's `lang`; a word with no break point still breaks inside the tile.
  const line = wraps ? 'min-w-0 wrap-break-word hyphens-auto' : 'truncate'
  const label = (text: string): ReactNode => (wraps ? wholeWords(text) : text)
  const resolved = resolveFrame({ phase, empty }, 'StatCell')
  const printed = phase !== undefined || resolved.tag !== 'ready'
  const staleText = useStaleText(resolved.tag === 'stale' && resolved.refreshFailed)
  const rows = rowsOf(props.rows)
  const numbers = useFormat()
  const meterColumns = meterColumnsOf(rows, numbers)
  const figure = formatValue(value ?? null, numbers)
  const standard = useStandardActions()
  const hidden = srText === undefined ? undefined : true
  const spans = meter !== undefined || chart !== undefined || rows.length > 0
  const body = resolved.body
  // Read from the props, so no phase moves the foot.
  const footOnBase = delta === undefined && !spans
  const targeted = href !== undefined || onClick !== undefined
  const root = cn(
    // `isolate`: the cell's raised action stacks inside it, never over a sticky page bar.
    'relative isolate grid min-w-0 grid-cols-1',
    variant === null && 'grid-rows-[repeat(10,auto)]',
    // A linked or pressable cell lifts its surface on hover: its stretched target is the whole cell.
    // The wash is 60% of the row hover (3% ink in light): the cell is many rows' area, so the full
    // step reads aggressive here (`stat-cell-hover.test.tsx` holds it under the table row's step).
    targeted && 'hover:bg-accent/60',
    variant === 'strip' && STRIP_CELL,
    variant === 'cards' && 'row-span-10 mb-3 grid-rows-subgrid',
    variant === 'tiles' && 'row-span-10 mb-3 grid-rows-subgrid rounded-card bg-inset px-4 py-3',
    // The group draws one message over the cells: a strip keeps each caption, cards hold only their size.
    collapsed && (variant === 'cards' || variant === 'tiles') && 'invisible',
    // The group's message runs across the row: no column divider may cross its words or its Retry.
    collapsed &&
      variant === 'strip' &&
      'border-l-0 pl-[calc(var(--basalt-card-edge)+1px)] [&>:not([data-slot=stat-caption]):not([data-slot=stat-target]):not([data-slot=target-menu])]:invisible',
  )
  const heading = (
    <>
      <p className={cn(line, 'text-xs font-medium text-muted-foreground')}>{label(title)}</p>
      {subtitle !== undefined && (
        <p className={cn(line, 'text-xs text-muted-foreground', !wraps && 'shrink-[2]')}>
          {label(subtitle)}
        </p>
      )}
    </>
  )
  const inner = (
    <>
      {href !== undefined && <Target label={title} href={href} />}
      {onClick !== undefined && <Target label={title} onClick={onClick} />}
      <div data-slot="stat-caption" className={wraps ? T_CAPTION_WRAP : T_CAPTION}>
        {swatch !== undefined && (
          <span
            data-slot="stat-swatch"
            aria-hidden="true"
            className={cn('mr-0.5 size-2 shrink-0 rounded-full', wraps && 'mt-1')}
            style={{ background: `light-dark(${swatch.light}, ${swatch.dark})` }}
          />
        )}
        {Icon !== undefined && (
          <Icon
            className={cn('mr-0.5 size-3.5 shrink-0 text-muted-foreground', wraps && 'mt-px')}
            aria-hidden="true"
          />
        )}
        {/* In a tile the subtitle drops under a title that leaves it no room; elsewhere both are cut. */}
        {wraps ? <div className="flex min-w-0 flex-wrap gap-x-1">{heading}</div> : heading}
        {info !== undefined && (
          <InfoGlyph title={title} className="z-1 -my-1">
            {info}
          </InfoGlyph>
        )}
        {resolved.tag === 'stale' && (
          <span
            aria-hidden="true"
            className="ml-auto size-1.5 shrink-0 animate-pulse rounded-full bg-muted-foreground motion-reduce:animate-none"
          />
        )}
      </div>
      {srText !== undefined && <span className="sr-only">{srText}</span>}
      <Figure
        resolved={resolved}
        figure={figure}
        unit={unit}
        series={series}
        status={status}
        words={wraps}
        hidden={hidden}
        solo={!spans}
        label={title}
        empty={resolved.tag === 'empty' ? resolved.empty : undefined}
        grouped={variant !== null}
        collapsed={collapsed}
      />
      {delta !== undefined && (
        <div data-slot="stat-base" aria-hidden={hidden} className={T_BASE}>
          {resolved.tag === 'loading' && (
            <>
              <div className={cn(BAR, 'h-5 w-12 shrink-0 rounded-full')} />
              {delta.label !== undefined && <div className={cn(BAR, 'h-3 w-1/3')} />}
            </>
          )}
          {body && !collapsed && (
            <>
              <DeltaBadge value={delta.value} polarity={delta.polarity} />
              {delta.label !== undefined && (
                <p className={cn(wraps ? line : 'min-w-0', 'text-xs text-muted-foreground')}>
                  {label(delta.label)}
                </p>
              )}
            </>
          )}
        </div>
      )}
      {meter !== undefined && (
        <div data-slot="stat-meter" aria-hidden={hidden} className={T_METER}>
          {resolved.tag === 'loading' ? (
            <MeterSkeleton />
          ) : (
            body && (
              <Meter
                {...meter}
                format={meter.format ?? meterFormatOf(value, unit, numbers)}
                readout={readoutFor(meter, value)}
              />
            )
          )}
        </div>
      )}
      {chart !== undefined && (
        <div data-slot="stat-chart" aria-hidden={hidden} className={T_CHART}>
          {resolved.tag === 'loading' && <div className={cn(BAR, 'h-full')} />}
          {body && (
            <PhaseBoundary
              fallback={({ reset }) => <ErrorLine kind={undefined} retry={reset} compact />}
            >
              <ChartSlot
                slot={chart}
                box={{ height: CHART_HEIGHT, phase: resolved.tag === 'stale' ? 'stale' : 'ready' }}
              />
            </PhaseBoundary>
          )}
        </div>
      )}
      {rows.map((row, i) => (
        <div key={row.label} data-slot="stat-row" aria-hidden={hidden} className={T_ROWS[i]}>
          {resolved.tag === 'loading' && <RowSkeleton />}
          {body && <Row row={row} columns={meterColumns} />}
        </div>
      ))}
      {resolved.tag === 'empty' && spans && !collapsed && (
        <div data-slot="stat-empty" className={SPAN_BODY}>
          <EmptyLine empty={resolved.empty} wrap />
        </div>
      )}
      {sub !== undefined && (
        <div
          data-slot="stat-foot"
          // A short foot stays level with its neighbour's first line, not centred in the taller track.
          className={cn(
            footOnBase ? T_FOOT_ON_BASE : T_FOOT,
            wraps && 'items-start',
            wraps && footOnBase && 'pt-1',
          )}
        >
          {resolved.tag === 'loading' ? (
            <div className={cn(BAR, 'h-3 w-3/4')} />
          ) : (
            <p
              data-monospace={subMono === true ? '' : undefined}
              className={cn(
                line,
                'text-xs text-muted-foreground',
                subMono === true && 'font-mono tabular-nums',
              )}
            >
              {label(sub)}
            </p>
          )}
        </div>
      )}
      {resolved.tag === 'stale' && <output className="sr-only">{staleText}</output>}
    </>
  )
  const common = {
    'data-slot': 'stat-cell',
    'data-phase': printed ? resolved.tag : undefined,
    'aria-busy': resolved.tag === 'loading' || undefined,
    role: 'group',
    'aria-label': title,
  } as const
  const element = {
    ...common,
    // Read from the props, so the group's lines hold in every phase.
    ...(rows.some((row) => row.points !== undefined || row.meter !== undefined) && {
      'data-row-trend': '',
    }),
    ...(targeted && { 'data-context-trigger': '' }),
  }
  const targetMenu = targeted && (
    <ActionRunScope>
      <TargetMenu
        enabled
        standard={(host) =>
          standard({
            ...elementTarget(host.querySelector('[data-slot="stat-target"]')),
            // Only a figure the cell draws: a loading, failed, empty or collapsed cell shows none.
            value:
              figure === null || !body || collapsed
                ? undefined
                : [figure, unit].filter((part) => part !== undefined).join(' '),
          })
        }
      />
    </ActionRunScope>
  )
  if (variant === 'cards') {
    // One element, so `data-slot="stat-cell"` survives: the card chrome is the `Card` class table.
    return (
      <div
        {...element}
        data-surface="card"
        className={cn(
          cardVariants({ flush: true }),
          root,
          'px-(--basalt-card-edge) py-3 [:where(&:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:h-full [:where(&:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:min-h-fit',
        )}
      >
        {inner}
        {targetMenu}
      </div>
    )
  }
  return (
    <div {...element} className={root}>
      {inner}
      {targetMenu}
    </div>
  )
}

type FigureProps = {
  resolved: ResolvedPhase
  figure: string | null
  unit: string | undefined
  series: StatCellProps['series']
  status: StatCellProps['status']
  /** A tile: the verdict's label wraps between words first. */
  words: boolean
  hidden: true | undefined
  /** No other track is declared, so a cause or an error is read in the figure's own track. */
  solo: boolean
  /** The cell's label: the default error text names it, as a card's title does. */
  label: string
  empty: Empty | undefined
  /** The cell sits in a `StatGroup`: a failed cell names itself and never prints a raw error text. */
  grouped: boolean
  /** The group draws one message for every cell: this figure track holds its height and says nothing. */
  collapsed: boolean
}

function Figure({
  resolved,
  figure,
  unit,
  series,
  status,
  words,
  hidden,
  solo,
  label,
  empty,
  grouped,
  collapsed,
}: FigureProps): ReactElement {
  if (collapsed && (resolved.tag === 'error' || resolved.tag === 'empty')) {
    return <div data-slot="stat-figure" aria-hidden="true" className={T_FIGURE} />
  }
  if (resolved.tag === 'loading') {
    return (
      <div data-slot="stat-figure" aria-hidden="true" className={T_FIGURE}>
        <div className={cn(BAR, 'h-6 w-20')} />
      </div>
    )
  }
  if (resolved.tag === 'offline') {
    return (
      <output data-slot="stat-figure" className={T_FIGURE}>
        <OfflineLine />
      </output>
    )
  }
  if (resolved.tag === 'error') {
    return (
      <div data-slot="stat-figure" className={T_FIGURE_WRAP}>
        <ErrorLine
          kind={resolved.kind}
          message={grouped && resolved.raw ? undefined : resolved.message}
          retry={resolved.retry}
          label={label}
        />
      </div>
    )
  }
  if (resolved.tag === 'empty' && empty !== undefined && solo) {
    return (
      <div data-slot="stat-figure" className={T_FIGURE_WRAP}>
        <EmptyLine empty={empty} wrap />
      </div>
    )
  }
  const dash = figure === null || resolved.tag === 'empty'
  const verdict = resolved.tag === 'empty' ? undefined : status
  // A dot alone needs no room of its own: the figure's track stays as it is.
  const worded = verdict !== undefined && verdict.labelHidden !== true
  return (
    <div
      data-slot="stat-figure"
      aria-hidden={hidden}
      className={worded ? T_FIGURE_STATUS : T_FIGURE}
    >
      <span
        data-basalt-figure=""
        className={cn(
          'truncate text-lg font-semibold tabular-nums @regular:text-display',
          dash && 'text-muted-foreground',
          // At the top of its line, so a status of three lines never pushes the figure down.
          worded && 'self-start leading-7 @regular:leading-8',
        )}
        style={series !== undefined && !dash ? { color: seriesInk(series) } : undefined}
      >
        {dash ? '–' : figure}
        {!dash && unit !== undefined && (
          <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>
        )}
      </span>
      {verdict !== undefined && <StatusMark status={verdict} words={words} />}
    </div>
  )
}

/** Calls the chart slot as a component, so a throw lands in the boundary and not in the cell. */
function ChartSlot({ slot, box }: { slot: BoxSlot; box: Box }): ReactNode {
  return slot(box)
}

/**
 * The widths a cell's meter rows share, so their tracks start and end at one x: its longest label and
 * longest figure, in `ch` with room for wide glyphs.
 */
type MeterColumns = { label: string; value: string }

const meterColumnsOf = (rows: readonly StatRow[], numbers: Format): MeterColumns => {
  const metered = rows.filter((row) => row.meter !== undefined)
  const ch = (texts: readonly string[]): string =>
    `${Math.ceil(Math.max(0, ...texts.map((text) => text.length)) * 1.15) + 1}ch`
  return {
    label: ch(metered.map((row) => row.label)),
    value: ch(
      metered.map((row) =>
        typeof row.value === 'number' ? (formatValue(row.value, numbers) ?? '') : row.value,
      ),
    ),
  }
}

function Row({ row, columns }: { row: StatRow; columns: MeterColumns }): ReactElement {
  const numbers = useFormat()
  const value = typeof row.value === 'number' ? formatValue(row.value, numbers) : row.value
  const trend = row.points !== undefined
  const metered = row.meter !== undefined
  return (
    <div className={cn('flex h-full min-w-0 items-center text-xs', trend ? 'gap-1.5' : 'gap-2')}>
      {row.part !== undefined && <RowKey part={row.part} />}
      {/* A long value is cut before the label is: without a trend the label keeps two fifths of the
          row, with one the value takes no more than that. */}
      {/* Beside a meter the label takes the cell's one label width, up to half the row: the track gives way. */}
      <span
        className={cn(
          'truncate text-muted-foreground',
          metered ? 'max-w-1/2 shrink-0' : trend ? 'min-w-0' : 'min-w-2/5 flex-1',
        )}
        {...(metered && { style: { width: columns.label } })}
      >
        {row.label}
      </span>
      {/* The trend takes what the label and the value leave, so it gives way before either is cut. */}
      {row.points !== undefined && (
        <span data-slot="stat-row-trend" className="flex min-w-0 flex-1 justify-end overflow-clip">
          <span className="block w-full max-w-16">
            <Sparkline points={row.points} height={ROW_TREND_HEIGHT} sentence={row.label} />
          </span>
        </span>
      )}
      {row.bar !== undefined && (
        <span aria-hidden="true" className="block h-1 w-10 shrink-0 rounded-full bg-selected">
          <span
            className="block h-full rounded-full bg-muted-foreground"
            style={{ width: `${barPercent(row.bar)}%` }}
          />
        </span>
      )}
      {row.meter !== undefined && (
        <span data-slot="stat-row-meter" className="flex min-w-0 flex-1 items-center">
          <Meter {...row.meter} bare />
        </span>
      )}
      <span
        data-monospace={row.mono === true ? '' : undefined}
        title={typeof row.value === 'string' ? row.value : undefined}
        className={cn(
          'truncate font-medium text-foreground tabular-nums',
          trend || metered ? 'max-w-2/5 shrink-0' : 'min-w-0',
          metered && 'text-end',
          row.mono === true && 'font-mono',
        )}
        {...(metered && { style: { minWidth: columns.value } })}
      >
        {value}
      </span>
      {row.delta !== undefined && (
        <DeltaBadge
          value={row.delta.value}
          polarity={row.delta.polarity}
          className="h-4 shrink-0 px-1"
        />
      )}
    </div>
  )
}

/** The meter's own paint for the part, so a row and its segment cannot read apart. */
function RowKey({ part }: { part: NonNullable<StatRow['part']> }): ReactElement {
  const paint = partPaint(part)
  return (
    <span
      data-slot="stat-row-key"
      data-tone={part.tone}
      data-outline={part.outline === true ? '' : undefined}
      aria-hidden="true"
      style={paint.style}
      className={cn('-mr-0.5 size-2 shrink-0 rounded-full', paint.className)}
    />
  )
}

const barPercent = (bar: { value: number; max: number }): number =>
  Number.isFinite(bar.value) && bar.max > 0
    ? Math.min(100, Math.max(0, (bar.value / bar.max) * 100))
    : 0

function RowSkeleton(): ReactElement {
  return (
    <div aria-hidden="true" className="flex h-full items-center justify-between gap-6">
      <div className={cn(BAR, 'h-3 w-1/3')} />
      <div className={cn(BAR, 'h-3 w-10')} />
    </div>
  )
}

function MeterSkeleton(): ReactElement {
  return (
    <div aria-hidden="true" className="flex h-full flex-col gap-1">
      <div className={cn(BAR, 'h-2 w-full rounded-full')} />
      <div className={cn(BAR, 'h-3 w-1/2')} />
    </div>
  )
}

export function ErrorLine({
  kind,
  message,
  retry,
  label,
  compact = false,
}: {
  kind: ErrorKind | undefined
  message?: string | undefined
  label?: string | undefined
  retry: (() => void) | undefined
  compact?: boolean
}): ReactElement {
  const t = useMessages(cards, common)
  const { owner: showRetry, ownerName } = useRetryRole(retry, label)
  const text =
    kind === 'forbidden'
      ? t('common.error.forbidden')
      : kind === 'not-found'
        ? t('common.error.notFound')
        : message?.trim()
          ? message
          : label?.trim()
            ? t('common.couldNotLoad', label)
            : t('common.error.default')
  return (
    <div
      role="alert"
      data-slot="stat-error"
      className={cn(
        'flex min-w-0 items-center gap-2',
        compact && 'h-full',
        retry !== undefined && !showRetry && 'flex-wrap',
      )}
    >
      <p
        className="min-w-0 text-xs text-foreground"
        title={kind === undefined && message?.trim() ? message : undefined}
      >
        <span className="inline-flex max-w-full items-center gap-1.5">
          <ErrorDot />
          <span className={cn(compact && 'truncate')}>{text}</span>
        </span>
      </p>
      {retry !== undefined &&
        (showRetry ? (
          <button type="button" className={ACTION} onClick={retry}>
            {t('common.retry')}
          </button>
        ) : (
          <RetryElsewhere
            ownerName={ownerName}
            className="min-w-0 basis-full text-xs wrap-anywhere text-muted-foreground"
          />
        ))}
    </div>
  )
}

/** A cell's cause wraps in its own track; a group's shared cause stays one truncated line in its banner. */
export function EmptyLine({ empty, wrap = false }: { empty: Empty; wrap?: boolean }): ReactNode {
  const t = useMessages(cards, common)
  const { cause, action, filtered } = empty
  return (
    <>
      <p className={cn('min-w-0 text-xs text-muted-foreground', !wrap && 'truncate')} title={cause}>
        {cause}
      </p>
      {filtered !== undefined ? (
        <button type="button" className={ACTION} onClick={filtered.reset}>
          {t('common.clearFilters')}
        </button>
      ) : (
        action !== undefined &&
        ('href' in action ? (
          <AppLink href={action.href} className={ACTION}>
            {action.label}
          </AppLink>
        ) : (
          <button type="button" className={ACTION} onClick={action.onClick}>
            {action.label}
          </button>
        ))
      )}
    </>
  )
}

type TargetProps = { label: string } & Exclude<CardTarget, { href?: never; onClick?: never }>

/**
 * The stretched target: one transparent link or button over the whole cell, under the info glyph,
 * the retry and the action. Its focus ring is drawn inside the cell, which clips its own overflow.
 */
function Target(props: TargetProps): ReactElement {
  const className =
    'absolute inset-0 z-0 rounded-ctrl border-0 bg-transparent p-0 focus-ring focus-visible:-outline-offset-2'
  if ('href' in props) {
    return (
      <AppLink
        data-slot="stat-target"
        href={props.href}
        aria-label={props.label}
        className={className}
      />
    )
  }
  return (
    <button
      data-slot="stat-target"
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      className={className}
    />
  )
}
