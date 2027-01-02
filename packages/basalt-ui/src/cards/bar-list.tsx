import { useState } from 'react'
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactElement } from 'react'
import { AppLink } from '../core/link'
import { cn } from '../core/cn'
import type { Action } from '../core/action'
import { ObjectMenu } from '../core/object-menu'
import { useStandardActions } from '../core/use-standard-actions'
import { bindActions, elementTarget } from '../core/standard-actions'
import { HostTitleContext } from '../core/could-not-load'
import { itemsEmpty, legendColor, resolveFrame } from '../core/phase'
import type { FrameState, LegendColor } from '../core/phase'
import type { FocusLink } from '../core/list-link'
import { useFormat } from '../core/format'
import { useRowsShown } from '../core/rows-shown'
import { useMessages } from '../core/messages/use-messages'
import { lists } from '../core/messages/lists'
import { FrameHeadBand } from '../core/frame-head'
import { Card, CardPhase, Inset } from '../ui/card'
import {
  bodyHeight,
  detailClass,
  growsBody,
  listRows,
  ROW_STEP,
  ScrollRegion,
  STACKED_ARM_ROWS,
} from './bar-list-scroll'
import type { DetailLines, ListRows } from './bar-list-scroll'
import { PartLine, usePartFocus } from './bar-list-parts'
import type { PartFocus } from './bar-list-parts'
import type { CardTarget, FrameHead, LegendEntry } from './contract'
import { Legend } from './data-panel'
import { linkedList, linkedRow, useRowsLink, useStands } from './list-focus'

/**
 * One ranked row. A row is a link, a button or inert; never a link and a button at once. The type
 * is declared here because `src/cards/contract.ts` has no `BarList` entry yet.
 */
export type BarListItem = CardTarget & {
  /** Identity across renders; defaults to the label. */
  key?: string
  label: string
  value: number
  /** A muted second figure or word after the label (a share, a status word). */
  secondary?: string | undefined
  /**
   * A muted line between the label and the bar, for words that must all be read (the names behind a
   * count). One line that truncates unless `detailLines` lets it wrap.
   */
  detail?: string | undefined
  /**
   * Let the `detail` wrap onto 2 to 6 lines, ending in an ellipsis past them, or onto as many as it
   * needs (`'all'`). A list whose rows all fit `bodyRows` grows to hold them; a longer one keeps its
   * height and scrolls.
   */
  detailLines?: DetailLines | undefined
  /**
   * The row's segments by series key (`BarListProps.series`), stacked in the series' order on the
   * list's one scale. `value` stays the printed total, so the parts sum to it.
   */
  parts?: Readonly<Record<string, number>>
  /**
   * One sentence per part, by series key as `parts`. It prints under the track while that part is
   * pointed at, or stepped to with Left and Right on the focused row (Up and Down step a linked
   * list's rows); a screen reader reads it with the row's parts. A row with sentences reserves their
   * line, two at most; a part that draws nothing has none.
   */
  partDetails?: Readonly<Record<string, string>>
}

/**
 * How a list joins a chart's focus, one form at most (`useFocusScope` or `useChartFocus` from
 * `basalt-ui/charts`). Every form maps a row by identity, never by position, so a sort keeps the link;
 * the list becomes one tab stop whose arrow keys, Home and End step its own rows and whose polite live
 * region names the row.
 *
 * - `{ focus, id }`: the chart's own records; `id(item)` names a row's `key ?? label`. Pointing at a row
 *   focuses its item, and an item focused elsewhere marks its row.
 * - `{ focus, holds }`: items of another grain; `holds(row, item)` is true for every item the row
 *   stands for (the hours of a window, the probes under a service). Pointing at a row focuses every
 *   item it holds (`focus.hold`; a cartesian chart draws a run as one x band); a focused item marks
 *   every row that holds it, and the rest dim. A row that holds nothing clears the focus.
 * - `{ focus, series }`: a row per series (a row per request kind beside bars stacked by the model
 *   that served it); `series(row)` is its key. Pointing at a row emphasises that series across every x
 *   and dims the rest; a series emphasised elsewhere (the legend, a table row) marks its row.
 *
 * @example
 * <BarList title="Regions" items={regions} focus={{ focus, id: (d) => d.region }} />
 * <BarList title="Windows" items={windows} focus={{ focus, holds: (w, h) => inWindow(w, h) }} />
 * <BarList title="Requests by kind" items={kinds} focus={{ focus, series: (row) => MODEL[row.key ?? row.label] }} />
 */
export type BarListFocus<I = unknown> = {
  focus?: FocusLink<BarListItem, I> | undefined
}

export type BarListProps<I = unknown> = FrameHead &
  FrameState &
  BarListFocus<I> & {
    /**
     * Rows in display order: sort them yourself, the list does not reorder. While loading, rows with
     * a `detail` shape the skeleton, so where rows come from the query pass placeholders until it
     * settles and the card keeps its height: `{ key, label: '', value: 0, detail, detailLines }` with
     * the rows' `detailLines`, a `detail` of about their length (the skeleton reserves the lines that
     * text takes), `partDetails` of the same lengths and the same `series`.
     */
    items: readonly BarListItem[]
    /**
     * What a row offers: a right click, a long press and Shift+F10 on it list these, then Open for a
     * row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value.
     * A row with none of `actions`, `href` and `onClick` keeps the browser's menu.
     */
    actions?: readonly Action<BarListItem>[] | undefined
    /**
     * The scale end every bar fills against. Default: the largest value. Pass the total of the rows
     * and the list reads as a part of a whole: each row's share prints, and the bars sum to the full
     * track.
     */
    max?: number
    /**
     * The body holds this many rows of height at every phase; more rows scroll. Any whole number from
     * 1; 1 for a whole in one stacked row. A list the page should read whole at rest (twelve months)
     * passes its length. Default 5.
     */
    bodyRows?: ListRows
    /** Formats each value. Default: the number in the provider's locale. */
    format?: (value: number) => string
    /**
     * The series a row's `parts` stack by: their order (first at the bar's start), their color and
     * a legend row under the header. With it each row's track draws its parts in the series colors,
     * 8 px tall; without it every bar is one neutral fill.
     */
    series?: readonly LegendEntry[]
    /**
     * `false` draws no legend row for `series`: the page's one legend sits elsewhere (a `ChartCard
     * legend` beside it keys the same colors), so the card does not repeat it.
     */
    legend?: false
    /** Draw every label in the mono face with tabular figures: ids, hashes, paths. */
    mono?: boolean
  }

/** A row's identity: the key a focus link's `id` names. */
const keyOf = (item: BarListItem): string => item.key ?? item.label

/** A row of body height, at least 40 px, and 44 px on a touch pointer, where a row can be a target: the label line, a gap and the 4 px track. A row keeps that height in a card a grid row stretched: the rows sit at the top and the free space is under the last. */
const ROW_BOX = 'flex w-full min-w-0 flex-col justify-center rounded-chip px-2'
const ROW = cn(ROW_BOX, 'min-h-10 gap-1.5 pointer-coarse:min-h-11')

/**
 * A row with a detail or a part-sentence line is at least 64 px, 84 with both. With a detail: the label, the detail and the track sit 4 px apart and 6 px of
 * padding on each side puts 12 px between rows, so a bar reads with its own label, never the next one.
 */
const DETAIL_ROW = cn(ROW_BOX, 'min-h-16 gap-1 py-1.5')

/** The body's step for a detail row, in the spacing scale: `min-h-16`. */
const DETAIL_STEP = 16

/** A detail row that also reserves a part's sentence: the line and its gap on top. */
const BOTH_STEP = 21

const TARGET =
  'border-0 bg-transparent text-left text-foreground no-underline hover:bg-accent focus-ring focus-visible:-outline-offset-2'

const isWhole = (items: readonly BarListItem[], max: number | undefined): boolean => {
  if (max === undefined || max <= 0) return false
  const total = items.reduce((sum, item) => sum + (Number.isFinite(item.value) ? item.value : 0), 0)
  return Math.abs(total - max) <= max * 1e-9
}

const percentOf = (value: number, scale: number): number =>
  Number.isFinite(value) && scale > 0 ? Math.min(100, Math.max(0, (value / scale) * 100)) : 0

/** Whether a row can print a part's sentence: a stacked list and a row that has one. */
const hasPartLine = (item: BarListItem, stacked: boolean): boolean =>
  stacked && item.partDetails !== undefined && Object.keys(item.partDetails).length > 0

/** A row with a line besides its label and track, so it takes the tall box. */
const isTall = (item: BarListItem, stacked: boolean): boolean =>
  item.detail !== undefined || hasPartLine(item, stacked)

/** The body's step for these rows: the tallest kind of row among them, `undefined` for one-line rows. */
const stepOf = (items: readonly BarListItem[], stacked: boolean): 16 | 21 | undefined => {
  if (items.some((item) => item.detail !== undefined && hasPartLine(item, stacked)))
    return BOTH_STEP
  return items.some((item) => isTall(item, stacked)) ? DETAIL_STEP : undefined
}

/**
 * The loading rows. Given rows with a `detail` or `partDetails`, it draws those rows: each reserves
 * those texts' own lines at this width by laying them out unseen. Otherwise it draws `rows` one-line rows.
 */
function BarSkeleton({
  rows,
  items,
  stacked,
}: {
  rows: number
  items: readonly BarListItem[]
  stacked: boolean
}): ReactElement {
  const bar = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
  const label = (
    <div className="flex h-5 items-center justify-between gap-6">
      <div className={cn(bar, 'h-3.5 w-1/3')} />
      <div className={cn(bar, 'h-3.5 w-10')} />
    </div>
  )
  return (
    <div aria-hidden="true" className="-mx-2 flex h-full flex-col overflow-clip">
      {stepOf(items, stacked) !== undefined
        ? items.slice(0, rows).map((item, i) => (
            <div
              key={i}
              data-slot="bar-list-skeleton-row"
              className={isTall(item, stacked) ? DETAIL_ROW : ROW}
            >
              {label}
              {item.detail !== undefined && (
                <span className="relative flex flex-col text-xs">
                  <span className={cn('invisible', detailClass(item.detailLines))}>
                    {item.detail || '\u00a0'}
                  </span>
                  <span className={cn(bar, 'absolute inset-y-0.5 left-0 w-1/2')} />
                </span>
              )}
              <div className={cn(bar, 'w-full', stacked ? 'h-2' : 'h-1')} />
              {hasPartLine(item, stacked) && (
                <span className="relative flex flex-col">
                  <PartLine
                    sentences={Object.entries(item.partDetails ?? {}).map(([key, text]) => ({
                      key,
                      text,
                    }))}
                    shown={undefined}
                  />
                  <span className={cn(bar, 'absolute top-0.5 left-0 h-3 w-1/2')} />
                </span>
              )}
            </div>
          ))
        : Array.from({ length: rows }, (_, i) => (
            <div
              key={i}
              data-slot="bar-list-skeleton-row"
              className="flex h-10 shrink-0 flex-col justify-center gap-1.5 pointer-coarse:h-11"
            >
              {label}
              <div className={cn(bar, 'h-1 w-full')} />
            </div>
          ))}
    </div>
  )
}

/**
 * A ranked list on one shared scale: label, a thin bar against the largest value, the value as
 * text and an optional muted second figure (`secondary`: a share, a status word, or the counts a
 * stacked row's segments carry, "11 gained, 9 dropped"). Each row is a link, a button or plain text. It holds
 * one body height at every phase (a row with `detailLines` makes it a floor that grows while every row
 * fits `bodyRows`), scrolls past `bodyRows`, and its loading skeleton draws the rows it
 * will become. A row with a `detail` makes each of the `bodyRows` 64 px instead of 40, read off the
 * rows passed: a loading, empty or error list given no rows stands at 40. A row with
 * `partDetails` stands at 64 too, and one with both a `detail` and sentences at 84, which then is
 * every row's step. Only a stacked list counts `partDetails`. Color belongs to a verdict, so a single bar is neutral; a row with `parts` stacks
 * them in the colors of `series`, and the name stays on its own line above the bar at every width.
 * Context menu: a right click, a long press or Shift+F10 on a row lists its `actions`, then Open for
 * a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value.
 *
 * @useWhen a card ranks a handful of named things by one number, or splits a total into its parts (a top-N list, a breakdown that replaces a donut), or ranks long names by a total stacked by kind (horizontal stacked bars)
 * @neverWhen the rows have several columns to compare (use a table) or the list is a stream of things that happened (use an event list)
 * @instead DataTable, EventList, RowList
 *
 * @example
 * <BarList
 *   title="Top projects"
 *   subtitle="by tokens"
 *   items={[{ label: 'argo', value: 1840, href: navTarget(linkOptions({ to: '/services/argo' })) }, { label: 'rb', value: 920 }]}
 *   phase={query}
 * />
 */
export function BarList<I = unknown>(props: BarListProps<I>): ReactElement {
  const { items, max, format, phase, empty, focus, series } = props
  const mono = props.mono ?? false
  const rows = listRows(props.bodyRows, 1)
  const { title, subtitle, icon, info, headingLevel, badge } = props
  const f = useFormat()
  const t = useMessages(lists)
  const rowsShown = useRowsShown()
  const standard = useStandardActions()
  const actions = props.actions ?? []
  const scale = max ?? items.reduce((top, item) => Math.max(top, item.value || 0), 0)
  const whole = isWhole(items, max)
  const show = format ?? ((n: number): string => f.number(n))
  const emptyState = itemsEmpty(empty, items.length === 0, t('lists.noItems'))
  // The body holds `rows` rows of height: past that it scrolls, and the header says how many show.
  // Only a body that is drawn says it, so the frame fills no slot before ready.
  const scrolls = items.length > rows && resolveFrame({ phase, empty: emptyState }, 'BarList').body
  const drawn = items.map((item) => {
    const segments = series === undefined ? undefined : segmentsOf(item, series, scale, show)
    const value = Number.isFinite(item.value) ? show(item.value) : '—'
    const secondary =
      item.secondary ??
      (whole && Number.isFinite(item.value)
        ? f.percent(item.value / scale, { maximumFractionDigits: 0 })
        : undefined)
    return { percent: percentOf(item.value, scale), segments, value, secondary }
  })
  // Every linked row maps by identity; the list steps its own rows.
  const link = useRowsLink(focus, items, keyOf)
  const [at, setAt] = useState<number | null>(null)
  const partFocus = usePartFocus()
  const enter = (row: number): void => {
    setAt(row)
    link?.enter(row)
  }
  const stacked = series !== undefined
  const detailed = items.some((item) => hasPartLine(item, stacked))
  /** The series keys of row `i`'s drawn parts that have a sentence. */
  const toldOf = (i: number): string[] =>
    drawn[i]?.segments?.filter((s) => s.detail !== undefined).map((s) => s.key) ?? []
  const listKeys = link === undefined ? undefined : linkedList(link, at, setAt)
  // The row the keys stepped to, while it still stands for the focus (a pointer elsewhere silences it).
  const stands = useStands(link, at)
  const row = at === null || !stands ? '' : sayRow(items[at], drawn[at])
  // A part the keys stepped to is said in place of its row.
  const stepped = partFocus.at?.keys === true ? partFocus.at : undefined
  const steppedRow = items.findIndex((item) => keyOf(item) === stepped?.row)
  const part = drawn[steppedRow]?.segments?.find((s) => s.key === stepped?.part)
  const said =
    part === undefined
      ? row
      : `${items[steppedRow]?.label}, ${part.label} ${part.text}. ${part.detail}`
  return (
    <div
      data-slot="bar-list"
      className="@container h-full min-w-0 in-[.basalt-prose]:mt-(--basalt-rhythm-2)"
    >
      <Card flush className="h-full">
        <FrameHeadBand
          slot="card"
          title={title}
          subtitle={subtitle}
          icon={icon}
          info={info}
          headingLevel={headingLevel}
          badge={badge}
          tools={
            scrolls ? (
              <span
                data-slot="bar-list-scroll-cue"
                className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
              >
                {rowsShown(rows, items.length)}
              </span>
            ) : undefined
          }
        />
        {props.legend !== false && series !== undefined && series.length > 0 && (
          <Legend entries={series} />
        )}
        <Inset
          className={cn('flex grow flex-col', ROW_STEP)}
          style={bodyHeight(
            rows,
            stepOf(items, stacked) ?? 'var(--basalt-card-bar-row)',
            // A part's sentence can take two lines, as a wrapped detail can.
            growsBody(items, rows) || (detailed && items.length <= rows),
          )}
        >
          <HostTitleContext.Provider value={title}>
            <CardPhase
              phase={phase}
              empty={emptyState}
              skeleton={<BarSkeleton rows={rows} items={items} stacked={series !== undefined} />}
              className="flex flex-1 flex-col"
              arms={rows < STACKED_ARM_ROWS ? 'line' : 'stack'}
            >
              {() => (
                <ScrollRegion label={title}>
                  {/* The explicit role is deliberate: `list-style: none` makes Safari drop the implicit one. */}
                  <ul
                    // oxlint-disable-next-line jsx-a11y/no-redundant-roles
                    role="list"
                    aria-label={title}
                    data-whole={whole ? '' : undefined}
                    className="-mx-2 my-0 flex flex-1 list-none flex-col p-0 focus-visible:outline-none"
                    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- with a shared focus the list is the one tab stop that steps it
                    {...listKeys}
                    {...(listKeys !== undefined && {
                      onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => {
                        if (event.target === event.currentTarget && at !== null) {
                          const item = items[at]
                          if (item && partFocus.key(event, keyOf(item), toldOf(at))) return
                          // Any other key leaves the row's part behind.
                          partFocus.clear()
                        }
                        listKeys.onKeyDown(event)
                      },
                      onBlur: (event: FocusEvent<HTMLUListElement>) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) partFocus.clear()
                        listKeys.onBlur(event)
                      },
                    })}
                  >
                    {items.map((item, i) => (
                      <ObjectMenu
                        key={item.key ?? `${item.label}-${i}`}
                        enabled={
                          actions.length > 0 ||
                          item.href !== undefined ||
                          item.onClick !== undefined
                        }
                        groups={({ host }) => [
                          bindActions(actions, item),
                          standard({
                            ...elementTarget(host.querySelector('[data-slot="bar-list-target"]')),
                            value: Number.isFinite(item.value) ? drawn[i]?.value : undefined,
                          }),
                        ]}
                      >
                        {(menu) => (
                          <li
                            data-slot="bar-list-row"
                            {...menu}
                            {...(link !== undefined && linkedRow(link, i, enter))}
                            // A row of plain text with actions is its own tab stop, for the menu key.
                            {...((actions.length > 0 || toldOf(i).length > 0) &&
                              link === undefined &&
                              item.href === undefined &&
                              item.onClick === undefined && { tabIndex: 0 })}
                            {...(toldOf(i).length > 0 && {
                              ...partFocus.leave,
                              onKeyDownCapture: (event: KeyboardEvent<HTMLLIElement>) => {
                                partFocus.key(event, keyOf(item), toldOf(i))
                              },
                            })}
                            className={cn(
                              'rounded-chip focus-ring focus-visible:-outline-offset-2',
                              'flex flex-col data-open:[&>*]:bg-accent',
                              link !== undefined && '[&[data-focused]>*]:bg-accent',
                            )}
                          >
                            <Row
                              item={item}
                              mono={mono}
                              partFocus={partFocus}
                              {...(drawn[i] as RowView)}
                            />
                          </li>
                        )}
                      </ObjectMenu>
                    ))}
                  </ul>
                  {(link !== undefined || detailed) && (
                    <output
                      aria-live="polite"
                      aria-atomic="true"
                      data-slot="bar-list-live"
                      className="sr-only"
                    >
                      {said}
                    </output>
                  )}
                </ScrollRegion>
              )}
            </CardPhase>
          </HostTitleContext.Provider>
        </Inset>
      </Card>
    </div>
  )
}

/** One drawn part of a stacked row: its series, its share of the track and its value as text. */
type Segment = {
  key: string
  label: string
  color: LegendColor
  percent: number
  text: string
  detail: string | undefined
}

/** A row's parts in the series' order; a part that is zero, negative or not a number draws nothing. */
function segmentsOf(
  item: BarListItem,
  series: readonly LegendEntry[],
  scale: number,
  show: (n: number) => string,
): Segment[] {
  return series.flatMap((s) => {
    const value = item.parts?.[s.key]
    if (value === undefined || !Number.isFinite(value) || value <= 0) return []
    return [
      {
        key: s.key,
        label: s.label,
        color: legendColor(s),
        percent: percentOf(value, scale),
        text: show(value),
        detail: item.partDetails?.[s.key],
      },
    ]
  })
}

/** What a row draws beside its item: its bar, its parts and its text. */
type RowView = {
  percent: number
  /** Present on a stacked list: the track draws these in place of the one neutral fill. */
  segments: readonly Segment[] | undefined
  value: string
  secondary: string | undefined
}

type RowProps = RowView & { item: BarListItem; mono: boolean; partFocus: PartFocus }

/** A row as the live region says it: its label, value, second figure and parts. */
function sayRow(item: BarListItem | undefined, view: RowView | undefined): string {
  if (item === undefined || view === undefined) return ''
  const parts = view.segments?.map((s) => `${s.label} ${s.text}`).join(', ')
  return [item.label, view.value, view.secondary, parts]
    .filter((part) => part !== undefined && part !== '')
    .join(', ')
}

/** The 8 px track of a stacked row: each part in its series color, a hairline between parts. */
function StackedTrack({
  segments,
  shown,
  point,
}: {
  segments: readonly Segment[]
  /** The series key of the part whose sentence shows. */
  shown: string | undefined
  point: (part: string) => void
}): ReactElement {
  const told = segments.some((s) => s.detail !== undefined)
  const sentences = segments.flatMap((s) =>
    s.detail === undefined ? [] : [{ key: s.key, text: s.detail }],
  )
  return (
    <>
      <span
        data-slot="bar-list-track"
        data-stacked=""
        aria-hidden="true"
        className="flex h-2 overflow-clip rounded-full bg-selected"
      >
        {segments.map((s) => (
          <span
            key={s.key}
            data-slot="bar-list-segment"
            data-series={s.key}
            {...(s.detail !== undefined && {
              onPointerEnter: () => point(s.key),
              onPointerDown: () => point(s.key),
              ...(s.key === shown && { 'data-focused': '' }),
            })}
            // The divider is a border inside the part's own width, so the parts sum to the scale; a part that is
            // not zero keeps a width the eye reads as a mark, the track clips what the minimum adds.
            // The shown part rings itself inside its own edge: the track clips anything outside it.
            className="block h-full min-w-1.5 shrink-0 border-card-face bg-(--swatch-light) not-first:border-l data-focused:-outline-offset-2 data-focused:outline-2 data-focused:outline-foreground dark:bg-(--swatch-dark)"
            style={
              {
                width: `${s.percent}%`,
                '--swatch-light': s.color.light,
                '--swatch-dark': s.color.dark,
              } as CSSProperties
            }
          />
        ))}
      </span>
      <span className="sr-only">
        {segments
          .map((s) => [`${s.label} ${s.text}`, s.detail].filter(Boolean).join(', '))
          .join(told ? '; ' : ', ')}
      </span>
      {told && <PartLine sentences={sentences} shown={shown} />}
    </>
  )
}

function Row({
  item,
  mono,
  percent,
  segments,
  value,
  secondary,
  partFocus,
}: RowProps): ReactElement {
  const id = keyOf(item)
  const content = (
    <>
      <span className="flex min-w-0 items-baseline gap-2">
        <span
          data-slot="bar-list-label"
          className={cn('min-w-0 flex-1 truncate text-sm', mono && 'font-mono tabular-nums')}
          title={item.label}
          data-shot-cut="a row holds one line; its full name is in title"
        >
          {item.label}
        </span>
        {secondary !== undefined && (
          <span data-slot="bar-list-secondary" className="shrink-0 text-xs text-muted-foreground">
            {secondary}
          </span>
        )}
        <span data-slot="bar-list-value" className="shrink-0 text-sm font-medium tabular-nums">
          {value}
        </span>
      </span>
      {item.detail !== undefined && (
        <span
          data-slot="bar-list-detail"
          className={cn('text-xs text-muted-foreground', detailClass(item.detailLines))}
          {...(item.detailLines !== undefined && { title: item.detail })}
        >
          {item.detail}
        </span>
      )}
      {segments === undefined ? (
        <span
          data-slot="bar-list-track"
          aria-hidden="true"
          className="block h-1 rounded-full bg-selected"
        >
          <span
            data-slot="bar-list-fill"
            className="block h-full rounded-full bg-muted-foreground"
            style={{ width: `${percent}%` }}
          />
        </span>
      ) : (
        <StackedTrack
          segments={segments}
          shown={partFocus.at?.row === id ? partFocus.at.part : undefined}
          point={(part) => partFocus.point(id, part)}
        />
      )}
    </>
  )
  const row = isTall(item, segments !== undefined) ? DETAIL_ROW : ROW
  if (item.href !== undefined) {
    return (
      <AppLink data-slot="bar-list-target" href={item.href} className={cn(row, TARGET)}>
        {content}
      </AppLink>
    )
  }
  if (item.onClick !== undefined) {
    return (
      <button
        data-slot="bar-list-target"
        type="button"
        onClick={item.onClick}
        className={cn(row, TARGET)}
      >
        {content}
      </button>
    )
  }
  return <div className={row}>{content}</div>
}
