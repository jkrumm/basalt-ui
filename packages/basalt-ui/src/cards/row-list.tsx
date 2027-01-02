import { useState } from 'react'
import type { CSSProperties, MouseEvent, ReactElement, ReactNode } from 'react'
import { AppLink } from '../core/link'
import { cn } from '../core/cn'
import type { Action, CheckedAction, MenuEntry } from '../core/action'
import { cardMenuChunk } from '../core/card-menu-chunk'
import { ObjectMenu } from '../core/object-menu'
import { lazyPart } from '../core/use-chunk'
import { useStandardActions } from '../core/use-standard-actions'
import { bindActions, elementTarget } from '../core/standard-actions'
import { HostTitleContext } from '../core/could-not-load'
import { itemsEmpty, resolveFrame } from '../core/phase'
import type { CardAction, FrameState } from '../core/phase'
import type { Box, BoxSlot, IconComponent, LinkHref, Tone } from '../core/ports'
import type { IdLink } from '../core/list-link'
import { useRowsShown } from '../core/rows-shown'
import { enterOf } from '../core/enter'
import type { EnterDelay } from '../core/enter'
import { useMessages } from '../core/messages/use-messages'
import { lists } from '../core/messages/lists'
import { FrameHeadBand } from '../core/frame-head'
import { actionEnabled, actionReason } from '../core/action'
import { REASON_BUTTON, ReasonTip } from '../core/reason-tip'
import { useActionRunScope } from '../core/action-run'
import { readLabel } from '../core/label'
import { useLocale } from '../core/use-locale'
import { Avatar } from '../ui/avatar'
import { Button } from '../ui/button'
import { Card, CardPhase, Inset } from '../ui/card'
import { Status } from '../ui/status'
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
import type { FrameHead } from './contract'
import { linkedList, linkedRow, revealMarkedRows, useRowsLink } from './list-focus'
import { FlatBox, hairlineRule } from './row-list-flat-box'
import type { FlatRowListProps } from './row-list-flat'
import { RowValue } from './row-value'

/** The hairline of a bare or card list: a rule across the row's full width, so it stays straight end to end. */
const HAIRLINE = hairlineRule('before:inset-x-0')

/** An act of a flat row: a link or a handler, and `disabled` while the handler's work is running. */
export type RowAct = CardAction & { disabled?: boolean | undefined }

/**
 * Where a row leads: a link, a button or nothing. With both, the row is a link that keeps its `href`
 * for a new tab and `onClick` hears every click on it: call `preventDefault` to stay on the page,
 * and leave a click with a modifier key to the browser.
 */
type RowTarget =
  | { href: LinkHref; onClick?: ((event: MouseEvent<HTMLElement>) => void) | undefined }
  | { href?: never; onClick: (event: MouseEvent<HTMLElement>) => void }
  | { href?: never; onClick?: never }

/**
 * One row. The type is declared here because `src/cards/contract.ts` has no `RowList` entry.
 */
export type RowListItem = RowTarget & {
  /** Identity across renders; defaults to the label. */
  key?: string
  /**
   * The name, one line that truncates unless `labelLines` lets it wrap. On a flat list (`size`),
   * `'all'` wraps the whole name and the row grows; a count wraps only a 72 px row, onto two lines.
   */
  label: string
  /** Let the label wrap onto 2 to 6 lines, or onto as many as it needs (`'all'`). */
  labelLines?: DetailLines
  /** Draws the label semibold: something in the row is unread. */
  fresh?: boolean | undefined
  /** A muted word after the label on the same line (a stage, a kind). */
  meta?: string
  /**
   * A muted second line under the label. One line that truncates unless `detailLines` lets it wrap;
   * use `lines={2}` on the list.
   */
  detail?: string
  /**
   * Let the `detail` wrap onto 2 to 6 lines, ending in an ellipsis past them, or onto as many as it
   * needs (`'all'`): a row of names that must all be read. A list whose rows all fit `bodyRows`
   * grows to hold them; a longer one keeps its height and scrolls.
   *
   * @example
   * { label: '5', detail: 'Ana, Ben, Cy, Dee, Eli, Fay, Gus, Hal', detailLines: 'all' }
   */
  detailLines?: DetailLines
  /** The figure at the row's end, printed as given (format it yourself). */
  value?: string
  /**
   * The full form of a short `value`, in a tooltip while the pointer rests on it and read after the
   * value by a screen reader: the absolute time behind a relative age. A touch screen never shows it,
   * so a fact every reader needs goes in `valueDetail`. Needs `value`.
   *
   * @example
   * { label: 'Bank feed', value: f.relative(at, now), valueTooltip: f.dateTime(at) }
   */
  valueTooltip?: string
  /** A muted second line under `value`. Use `lines={2}` on the list. */
  valueDetail?: string
  /**
   * A face before the label: the picture at `src`, else the `icon`, else the label's letters (also
   * while the picture loads and if it fails), so `{}` draws the letters. It is decoration beside the
   * name. Give it to every row of a list or to none, so the labels start at one x.
   *
   * @example
   * { label: 'Grafana', mark: { src: '/icons/grafana.png' } }
   */
  mark?: { src?: string | undefined; icon?: IconComponent | undefined } | undefined
  /**
   * A small chart between the name and the figure, drawn in a box 20 px high and up to 96 px wide:
   * a `Sparkline` or `MiniBars`. The charts of all rows share one column. It gives way first in a
   * narrow list, then the `detail`, never the label or the value (a label past half the list's width
   * is still cut).
   *
   * @example
   * {
   *   label: 'Grafana',
   *   chart: (box) => <MiniBars points={days} height={box.height} sentence="Up 29 of 30 days" />,
   *   value: '99.9 %',
   * }
   */
  chart?: BoxSlot | undefined
  /** A dot and a word for the row's verdict, before the value. */
  status?: { tone: Tone; label: string }
  /**
   * Flat lists (`size`) only: the glyph before the name, tinted by `tone`; `label` names it for a
   * screen reader. A `warn` sign on a row with no `tone` also turns the `detail` to the warn ink (stuck).
   */
  sign?: { icon: IconComponent; label: string; tone?: Tone | undefined } | undefined
  /**
   * Flat lists only: makes the sign a button, drawn as `icon` where the `sign` stands, in its ink (a
   * check that closes the row): a press, Enter or Space runs `onPress` and does not open the row.
   * `label` names the act; the row's name follows it in the button's accessible name, and the `sign`
   * keeps its `label`. On touch the sign column of the whole
   * list widens to hold a 44 px target off the name. The button stands in place of a `picture` or
   * `lead` of its row.
   */
  signAct?: { icon: IconComponent; label: string; onPress: () => void } | undefined
  /** Flat lists of 72 px rows only: a picture in place of the sign, 92 by 56, decoration. */
  picture?: string | undefined
  /** Flat lists only: the 112 px column (a product, a repo). */
  place?: string | undefined
  /** Flat lists only: the 104 px column (who works on it). */
  seat?: string | undefined
  /** Flat lists only: tints the whole row, for a fault or a warning. */
  tone?: 'bad' | 'warn' | undefined
  /**
   * Flat lists only: the id of the change the row stands for. The row, and every `ChangeMark` and
   * other part of that id on the page, light together under the pointer or the keyboard.
   *
   * @example
   * { key: '7', label: 'Mail saves', change: '7' }
   */
  change?: string | undefined
  /**
   * Flat lists only: the text before the name in place of the sign, a place in an order or a few
   * characters (28 px).
   */
  lead?: string | undefined
  /** Flat lists only: the row's button, for a fault or an ask. */
  act?: RowAct | undefined
  /** Flat lists only: a second, quieter button after `act`. */
  secondAct?: RowAct | undefined
  /**
   * Flat lists only: quiet words before the buttons ("behind 1 landing" beside Undo); in a narrow box
   * they join the second line.
   */
  actNote?: string | undefined
  /**
   * Flat lists only: what stands open under the row, inside it: answer buttons, a reply form. It
   * starts under the name, and a click in it is not a click on the row.
   */
  below?: ReactNode
  /** Flat lists only: `data-*` attributes of the row's element, for a test or a delegated click handler. */
  data?: Readonly<Record<`data-${string}`, string>> | undefined
  /** The row's depth in a tree or a chain: each level indents the label by 12 px. */
  indent?: number
}

export type RowListProps<I = unknown> = FrameHead &
  FrameState & {
    /**
     * Draw the rows alone, for a host that already draws a card and a title: no card, no head and no
     * padding of its own, so the words start on the host's content edge. The surface of a hovered or
     * current row reaches 8 px past that edge, so the host needs that much padding. `title` is then
     * only the list's accessible name and the noun of its error line. `subtitle`, `icon`, `info`,
     * `badge`, `headingLevel` and the count of a list that scrolls go with the head, so a bare list
     * usually takes `bodyRows: 'fit'`.
     *
     * @example
     * <RowList bare title="Open Issues" items={rows} bodyRows="fit" />
     */
    bare?: boolean | undefined
    /** Rows in display order: the list never re-sorts. */
    items: readonly RowListItem[]
    /**
     * The row open in a detail beside the list, named by its `key` (its label where it has none): it
     * takes `aria-current` and a surface under the whole row, inline action buttons included. A row
     * whose typed route link is the current page is marked the same way by the router, so pass
     * `active` for a button, a plain row or a link the router does not match, and never for a
     * different row than the router marks.
     */
    active?: string | null | undefined
    /**
     * A number (whole, 1 or more; default 5) holds that many rows of height at every phase; more rows
     * scroll. `'fit'` is for a page that owns the scroll: the list is as tall as its rows, nothing in it
     * scrolls, and every `label` and `detail` wraps whole unless its row sets `labelLines` or
     * `detailLines`. A `value` and `valueDetail` wrap too, in at most 40 % of the list's width.
     * The loading state draws 5 rows.
     */
    bodyRows?: ListRows | 'fit'
    /**
     * What a row offers: a right click, a long press and Shift+F10 on it list these, then Open for a
     * row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value
     * for one with a `value`. A row with none of `actions`, `menu` entries, `href` and `onClick` keeps
     * the browser's menu.
     */
    actions?: readonly Action<RowListItem>[] | undefined
    /**
     * The entries only a menu can draw, built for each row and listed after its `actions`: a
     * `SubmenuAction` opens a nested list, and `checked` on an entry or a submenu item draws the
     * current choice with a tick. They take no record, so close over the row; their ids differ from
     * the ids of `actions`. They draw no `inlineActions` button. It is called as the list renders, so
     * keep it free of side effects.
     *
     * @example
     * <RowList
     *   title="Tasks"
     *   items={tasks}
     *   menu={(task) => [
     *     {
     *       id: 'move',
     *       label: 'Move to list',
     *       items: lists.map((list) => ({
     *         id: list.id,
     *         label: list.name,
     *         checked: list.id === listOf(task),
     *         run: () => moveTask(task, list.id),
     *       })),
     *     },
     *   ]}
     * />
     */
    menu?: ((item: RowListItem) => readonly (MenuEntry | CheckedAction)[]) | undefined
    /**
     * How many of the `actions` that carry an `icon` also draw as icon buttons at the row's end, in
     * order, so a reader on a touch screen reaches them without a long press: 1, 2 or 3. The menu
     * keeps every action. Each button is named by its label and runs on its row; an action with an
     * `href` is a link. A row without `actions` draws none.
     *
     * @example
     * <RowList title="Rooms" items={rooms} actions={[pin, remove]} inlineActions={2} />
     */
    inlineActions?: 1 | 2 | 3 | undefined
    /**
     * When each row arrives, in ms after the list mounts: a row fades in and rises 4 px at the delay
     * you return, so a list can build in step with something else on the page. `undefined` leaves
     * that row there at once. Reduced motion shows every row at once. It times a row's first draw: a
     * row that appears later enters on its delay too.
     *
     * @example
     * <RowList title="Votes" items={votes} enterDelay={(vote) => wave.delayOf(vote.key)} />
     */
    enterDelay?: EnterDelay<RowListItem> | undefined
    /** Lines per row, 1 or 2 (a row with a `detail` or `valueDetail` is two). Sets the body height. Default 1. */
    lines?: 1 | 2
    /** Draw every label in the mono face with tabular figures: ids, hashes, paths. */
    mono?: boolean
    /**
     * What sits between rows. `none` (default): spacing, and a surface under the hovered or focused
     * row. `hairline`: a rule in the grid token, never ink.
     */
    separator?: 'none' | 'hairline'
    /**
     * A chart's focus over the same records (`useFocusScope` or `useChartFocus`), mapped by id:
     * `id(item)` names a row's `key ?? label`, so a sort keeps the link. Pointing at a row focuses its
     * item, an item focused elsewhere marks its row, and the list becomes one tab stop whose arrow keys,
     * Home and End step its rows and focus their items; Escape clears. A row marked from outside, a
     * chart's pointer included, is scrolled into the list's body when it is out of sight; the page
     * never moves.
     *
     * @example
     * <RowList title="Open Issues" items={rows} focus={{ focus, id: (issue) => issue.key }} />
     */
    focus?: IdLink<I> | undefined
    size?: never
    groups?: never
  }

/** A row's identity: the key a focus link's `id` names. */
const keyOf = (item: RowListItem): string => item.key ?? item.label

/** The fewest rows a body holds: one, so a one-row list is one row tall. */
const FEWEST_ROWS = 1

// The surface, hover and current alike, is the `li`'s: one width and one radius at every state,
// 5 px so it steps down from the inset's 10 px. The `ul` bleeds it 8 px past the content edge and
// the row's own `px-2` puts the words back on it.
const ROW_BASE = 'flex w-full min-w-0 items-center justify-between gap-3 rounded-chip px-2'
/** A row is at least 40 px (`lines` 1) or 48 px (`lines` 2); a one-line row can be a target, so it is 44 px on a touch pointer. */
const ROW_HEIGHT = { 1: 'min-h-10 pointer-coarse:min-h-11', 2: 'min-h-12' } as const
/**
 * The list's tracks when a row has a `status`: name, status, figure, then the inline buttons. Every row
 * and its target take them as subgrids, so the status of all rows starts at one x.
 */
const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_auto_auto]'
const COLUMNS_WITH_BUTTONS = 'grid grid-cols-[minmax(0,1fr)_auto_auto_auto]'
/**
 * The tracks when a row has a `chart`: name, chart (96 px and its gap), status, figure, then the inline
 * buttons. The name
 * track is never narrower than its label, so the chart's track takes only what is left, up to 96 px.
 */
const CHART_COLUMNS = 'grid grid-cols-[minmax(auto,1fr)_minmax(0,6.75rem)_auto_auto]'
const CHART_COLUMNS_WITH_BUTTONS =
  'grid grid-cols-[minmax(auto,1fr)_minmax(0,6.75rem)_auto_auto_auto]'
/** The chart box's height: inside the 40 px of a one-line row. */
const ROW_CHART_HEIGHT = 20
const TARGET =
  'border-0 bg-transparent text-left text-foreground no-underline focus-ring focus-visible:-outline-offset-2'

function RowSkeleton({ rows, lines }: { rows: number; lines: 1 | 2 }): ReactElement {
  const bar = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
  return (
    <div aria-hidden="true" className="flex h-full flex-col overflow-clip">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={cn(
            'flex shrink-0 items-center justify-between gap-6',
            lines === 2 ? 'h-12' : 'h-10 pointer-coarse:h-11',
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className={cn(bar, 'h-3.5 w-1/3')} />
            {lines === 2 && <div className={cn(bar, 'h-3 w-2/3')} />}
          </div>
          <div className={cn(bar, 'h-3.5 w-10')} />
        </div>
      ))}
    </div>
  )
}

/** The icon buttons beside a row's target: the first `inlineActions` actions that have an icon. */
function RowButtons({
  item,
  actions,
}: {
  item: RowListItem
  actions: readonly Action<RowListItem>[]
}): ReactElement {
  const locale = useLocale()
  const { run: ask, dialog } = useActionRunScope()
  return (
    <span data-slot="row-list-actions" className="flex shrink-0 items-center">
      {dialog}
      {actions.map((action) => {
        const { id, label, icon: Icon, href, destructive, loading } = action
        const name = readLabel(label, locale)
        const reason = actionReason(action, item)
        const live = actionEnabled(action, item)
        const link =
          href === undefined || reason !== undefined ? {} : { render: <AppLink href={href} /> }
        return (
          <ReasonTip key={id} title={name} reason={reason}>
            {(describe) => (
              <Button
                variant="ghost"
                size="sm"
                shape="icon"
                aria-label={name}
                {...(reason === undefined
                  ? {
                      title: name,
                      disabled: !live,
                      ...(destructive === true && { className: 'text-bad' }),
                    }
                  : REASON_BUTTON)}
                {...describe}
                loading={loading?.(item) === true}
                onClick={(event) => {
                  // The row's own click is the focus pin: a button is not a click on the row.
                  event.stopPropagation()
                  if (reason === undefined) ask(action, item)
                }}
                {...link}
              >
                {Icon !== undefined && <Icon />}
              </Button>
            )}
          </ReasonTip>
        )
      })}
    </span>
  )
}

type RowProps = {
  item: RowListItem
  mono: boolean
  lines: 1 | 2
  current: boolean
  /** The shared tracks the list draws its rows on: `CHART_COLUMNS`, `COLUMNS` or none. */
  tracks: 'chart' | 'status' | undefined
  phase: Box['phase']
  /** `bodyRows: 'fit'`: the figure wraps, and a name and a detail too unless the row counts its lines. */
  whole: boolean
}

/** Calls the chart slot as a component, so a throw lands in the card's boundary. */
function RowChart({ chart, phase }: { chart: BoxSlot; phase: Box['phase'] }): ReactNode {
  return chart({ height: ROW_CHART_HEIGHT, phase })
}

function Row({ item, mono, lines, current, tracks, phase, whole }: RowProps): ReactElement {
  const labelLines = item.labelLines ?? (whole ? 'all' : undefined)
  const detailLines = item.detailLines ?? (whole ? 'all' : undefined)
  const columns = tracks === 'status'
  const charted = tracks === 'chart'
  const marked = item.mark !== undefined
  const indent = item.indent ?? 0
  const figure = item.value !== undefined || item.valueDetail !== undefined
  const main = (
    <span
      {...(!marked && { 'data-slot': 'row-list-main' })}
      className={cn(
        'flex flex-1 flex-col',
        // A chart's track is sized after the name's: only a name with no floor of its own has one.
        (!charted || marked) && 'min-w-0',
        // A row with no status, or no figure either, gives its name the empty tracks.
        columns && item.status === undefined && (figure ? 'col-[1/3]' : 'col-[1/4]'),
      )}
      {...(indent > 0 && {
        style: { paddingInlineStart: `calc(var(--spacing) * ${indent * 3})` } as CSSProperties,
      })}
    >
      <span className={cn('flex min-w-0 items-baseline gap-2', whole && 'flex-wrap gap-y-0')}>
        <span
          data-slot="row-list-label"
          className={cn(
            'min-w-0 text-sm',
            // The widest a label holds its track open against the chart.
            charted && 'max-w-[50cqi]',
            detailClass(labelLines),
            // Also breaks an unbroken token inside a chart's `auto` track.
            whole && 'wrap-anywhere',
            mono && 'font-mono tabular-nums',
            item.fresh === true && 'font-semibold',
          )}
          title={item.label}
        >
          {item.label}
        </span>
        {item.meta !== undefined && (
          <span
            data-slot="row-list-meta"
            className={cn('text-xs text-muted-foreground', whole ? 'wrap-anywhere' : 'shrink-0')}
          >
            {item.meta}
          </span>
        )}
      </span>
      {item.detail !== undefined && (
        <span
          data-slot="row-list-detail"
          className={cn(
            'text-xs text-muted-foreground',
            detailClass(detailLines),
            whole && 'wrap-anywhere',
            // Fills the name's track and never widens it, so the detail gives way before the chart's track is empty.
            charted && 'contain-inline-size',
          )}
          {...(item.detailLines !== undefined && { title: item.detail })}
        >
          {item.detail}
        </span>
      )}
    </span>
  )
  const content = (
    <>
      {item.mark === undefined ? (
        main
      ) : (
        <span
          data-slot="row-list-main"
          className={cn(
            'flex flex-1 items-center gap-2',
            !charted && 'min-w-0',
            columns && item.status === undefined && (figure ? 'col-[1/3]' : 'col-[1/4]'),
          )}
        >
          <Avatar
            name={item.label}
            {...(item.mark.src !== undefined && { src: item.mark.src })}
            {...(item.mark.icon !== undefined && { icon: item.mark.icon })}
            size="sm"
            shape="object"
            aria-hidden="true"
          />
          {main}
        </span>
      )}
      {item.chart !== undefined && (
        <span data-slot="row-list-chart" className="col-start-2 ms-3 h-5 min-w-0 overflow-clip">
          <RowChart chart={item.chart} phase={phase} />
        </span>
      )}
      {item.status !== undefined && (
        <Status
          tone={item.status.tone}
          className={cn(
            'shrink-0',
            columns && 'col-start-2 justify-self-start ps-3',
            charted && 'col-start-3 justify-self-start ps-3',
          )}
        >
          {item.status.label}
        </Status>
      )}
      {figure && (
        <span
          className={cn(
            'flex shrink-0 flex-col items-end text-sm tabular-nums',
            // A long figure gives the name its room: it wraps in at most this share of the list.
            whole && 'max-w-[40cqi] text-end wrap-anywhere',
            columns && 'col-start-3 ps-3',
            charted && 'col-start-4 ps-3',
          )}
        >
          {item.value !== undefined && <RowValue value={item.value} full={item.valueTooltip} />}
          {item.valueDetail !== undefined && (
            <span data-slot="row-list-value-detail" className="text-xs text-muted-foreground">
              {item.valueDetail}
            </span>
          )}
        </span>
      )}
    </>
  )
  const row = cn(
    ROW_BASE,
    ROW_HEIGHT[lines],
    (labelLines !== undefined || detailLines !== undefined) && 'py-1.5',
    columns && 'col-span-3 grid grid-cols-subgrid gap-0',
    charted && 'col-span-4 grid grid-cols-subgrid gap-0',
  )
  if (item.href !== undefined) {
    return (
      <AppLink
        data-slot="row-list-target"
        href={item.href}
        {...(item.onClick !== undefined && { onClick: item.onClick })}
        aria-current={current ? 'true' : undefined}
        className={cn(row, TARGET)}
      >
        {content}
      </AppLink>
    )
  }
  if (item.onClick !== undefined) {
    return (
      <button
        data-slot="row-list-target"
        type="button"
        onClick={item.onClick}
        aria-current={current ? 'true' : undefined}
        className={cn(row, TARGET)}
      >
        {content}
      </button>
    )
  }
  return (
    <div aria-current={current ? 'true' : undefined} className={row}>
      {content}
    </div>
  )
}

/**
 * A list of rows beside a chart: a label with a muted word and a second line, a verdict dot and
 * word, and a figure at the end. Quiet by default: rows are separated by spacing, the hovered or
 * focused row takes a surface, and `separator="hairline"` opts in to a rule in the grid token. Each
 * row is a link, a button or plain text. Pass the chart's `useChartFocus` as `focus` and a row and
 * its mark are one item. Beside a detail, `active` marks the open row. It holds one body height at
 * every phase (a row with `labelLines` or `detailLines` makes it a floor that grows while every row fits `bodyRows`),
 * scrolls past `bodyRows` and its loading skeleton draws the rows it will become. `bodyRows: 'fit'`
 * drops the fixed body: rows wrap whole, the list is as tall as its rows and the page scrolls.
 * Context menu: a right click, a long press or Shift+F10 on a row lists its `actions` and `menu`
 * entries (submenus and ticked choices), then Open for
 * a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value
 * for one with a `value`.
 *
 * With `size` the list is flat, for a page of its own: no card, `title` optional (`label` then names
 * the list), rows of 32, 48 or 72 px with a sign, a `lead` text or a picture (which says when it
 * could not load and asks again), the name with its `detail` beside it (32) or under it, and the
 * columns `place`, `seat`, `chart` and `value` (112, 104, 72 and 56 px): a column a row of the list
 * fills is a track of every row, empty or not. A long `value` widens its track up to 40% of the box (20% beside `place` or `seat`) and is then cut. The `chart` column is for a thin bar with a tick at
 * its usual value, a bare `Meter` with a `target`. A row's `actions` also open from a "..." button on
 * hover and focus, in 28 px kept free at the right end. `groups` puts heads
 * with a count and a fold over runs of rows, J, K and the arrows move between the rows, and in a box
 * under 512 px `place`, `seat` and `actNote` join the second line, after the `detail` and cut first, and the `chart` stands under the
 * `value` (56 px wide, the value's own track). A row takes `act` and `secondAct` buttons with an
 * `actNote` before them, an area `below` it that stays inside it, and `data-*` attributes in `data`;
 * with `href` and `onClick` it stays a link whose clicks `onClick` hears. A flat row draws no `status`, `meta`,
 * `valueDetail`, `indent` or `detailLines`. The loading state draws `bodyRows` rows of the
 * same height.
 *
 * @useWhen the rows are things of one kind, each with a name, an optional second line, a verdict and a figure, shown beside a chart that draws the same items (ids with ages, windows with hours, resources with a hop)
 * @neverWhen the rows have several columns to compare (use a table), rank by one number with a bar (use a bar list) or are a stream of things that happened (use an event list)
 * @instead DataTable, BarList, EventList
 *
 * @example
 * <RowList
 *   title="Open Issues"
 *   items={[
 *     {
 *       label: 'issue_2283',
 *       meta: 'building',
 *       detail: 'Lists: a bare border',
 *       value: '3.1 d',
 *       valueDetail: '2.4× typical',
 *     },
 *   ]}
 *   lines={2}
 *   mono
 *   focus={focus}
 *   phase={query}
 * />
 *
 * @example
 * <RowList title="Needs" items={[{ label: question, labelLines: 'all' }]} />
 * <RowList title="Inbox" items={threads} lines={2} bodyRows="fit" />
 *
 * @example
 * // A flat list of changes in two groups, under the page's own heading.
 * <RowList
 *   size={32}
 *   actions={changeActions}
 *   groups={[
 *     {
 *       label: 'Building',
 *       items: building.map((change) => ({
 *         label: change.name,
 *         chart: () => (
 *           <Meter bare value={change.min} max={60} target={change.usual} sentence={change.pace} />
 *         ),
 *       })),
 *     },
 *     { label: 'Set aside', fold: 'closed', items: aside },
 *   ]}
 * />
 *
 * @example
 * // A question answered in its row, and a change that opens beside the list on a plain click.
 * <RowList
 *   size={48}
 *   label="Waiting for you"
 *   items={[
 *     {
 *       label: question.text,
 *       lead: '1',
 *       below: <Answers question={question} />,
 *       data: { 'data-testid': 'question' },
 *     },
 *     {
 *       label: change.name,
 *       href: navTarget(linkOptions({ to: '/changes/$id', params: { id: change.id } })),
 *       onClick: (event) => {
 *         if (event.metaKey || event.ctrlKey || event.shiftKey) return
 *         event.preventDefault()
 *         openPanel(change.id)
 *       },
 *       actNote: 'behind 1 landing',
 *       act: { label: 'Undo', onClick: undo, disabled: busy },
 *     },
 *   ]}
 * />
 *
 * @example
 * // An app row: a face, the name and its uptime strip.
 * <RowList
 *   title="Apps"
 *   items={apps.map((app) => ({
 *     label: app.name,
 *     href: app.url,
 *     mark: { src: app.icon },
 *     chart: (box) => (
 *       <MiniBars
 *         form="capsules"
 *         points={app.days}
 *         height={box.height}
 *         sentence={`Up ${app.upDays} of 30 days`}
 *       />
 *     ),
 *     value: app.uptime,
 *   }))}
 * />
 */
export function RowList(props: FlatRowListProps): ReactElement
export function RowList<I = unknown>(props: RowListProps<I>): ReactElement
export function RowList<I = unknown>(props: RowListProps<I> | FlatRowListProps): ReactElement {
  return props.size === undefined ? <CardRowList {...props} /> : <FlatList {...props} />
}

/** A list without `size` never loads the flat one. */
const FlatRowList = /* @__PURE__ */ lazyPart<FlatRowListProps & { noRows: string }>(
  async () => (await import('./row-list-flat')).FlatRowList,
  FlatBox,
)

/** The flat list with the card list's empty line: a message key has one referencing file. */
function FlatList(props: FlatRowListProps): ReactElement {
  const t = useMessages(lists)
  return <FlatRowList {...props} noRows={t('lists.noRows')} />
}

function CardRowList<I = unknown>(props: RowListProps<I>): ReactElement {
  const { items, active, phase, empty, focus, title, subtitle, icon, info, headingLevel, badge } =
    props
  const link = useRowsLink(focus, items, keyOf)
  const [at, setAt] = useState<number | null>(null)
  const enter = (row: number): void => {
    setAt(row)
    link?.enter(row)
  }
  const fit = props.bodyRows === 'fit'
  const rows = listRows(
    typeof props.bodyRows === 'number' ? props.bodyRows : undefined,
    FEWEST_ROWS,
  )
  const lines = props.lines ?? 1
  const mono = props.mono ?? false
  const hairline = props.separator === 'hairline'
  const t = useMessages(lists)
  const rowsShown = useRowsShown()
  const standard = useStandardActions()
  const actions = props.actions ?? []
  const inline = actions
    .filter((action) => action.icon !== undefined)
    .slice(0, props.inlineActions ?? 0)
  const tracks = items.some((item) => item.chart !== undefined)
    ? 'chart'
    : items.some((item) => item.status !== undefined)
      ? 'status'
      : undefined
  const emptyState = itemsEmpty(empty, items.length === 0, t('lists.noRows'))
  const resolved = resolveFrame({ phase, empty: emptyState }, 'RowList')
  const scrolls = !fit && items.length > rows && resolved.body
  const bare = props.bare === true
  const bodyClass = cn('flex grow flex-col', lines === 1 && ROW_STEP)
  const bodyStyle = fit
    ? undefined
    : bodyHeight(
        rows,
        lines === 1 ? 'var(--basalt-card-bar-row)' : 12,
        growsBody(items, rows) ||
          (items.length <= rows && items.some((item) => item.labelLines !== undefined)),
        bare ? 0 : undefined,
      )
  const body = (
    <HostTitleContext.Provider value={title}>
      <CardPhase
        phase={phase}
        empty={emptyState}
        // The stacked arms' box is 96 px at least, which a 'fit' list of one or two rows is not.
        arms={
          rows < STACKED_ARM_ROWS || (fit && resolved.body && items.length < STACKED_ARM_ROWS)
            ? 'line'
            : 'stack'
        }
        skeleton={<RowSkeleton rows={rows} lines={lines} />}
        className="flex flex-1 flex-col"
      >
        {() => (
          <ScrollRegion label={title} fit={fit}>
            {/* The explicit role is deliberate: `list-style: none` makes Safari drop the implicit one. */}
            <ul
              // oxlint-disable-next-line jsx-a11y/no-redundant-roles
              role="list"
              ref={link === undefined ? undefined : revealMarkedRows}
              aria-label={title}
              className={cn(
                '-mx-2 my-0 list-none p-0 focus-visible:outline-none',
                tracks === 'status' && (inline.length > 0 ? COLUMNS_WITH_BUTTONS : COLUMNS),
                tracks === 'chart' &&
                  (inline.length > 0 ? CHART_COLUMNS_WITH_BUTTONS : CHART_COLUMNS),
              )}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- with a shared focus the list is the one tab stop that steps it
              {...(link !== undefined && linkedList(link, at, setAt))}
            >
              {items.map((item, i) => {
                const arrival = enterOf(props.enterDelay?.(item))
                const offers = actions.length > 0 || (props.menu?.(item).length ?? 0) > 0
                const interactive = offers || item.href !== undefined || item.onClick !== undefined
                return (
                  <ObjectMenu
                    key={item.key ?? `${item.label}-${i}`}
                    enabled={interactive}
                    {...(props.menu !== undefined && { chunk: cardMenuChunk })}
                    groups={({ host }) => [
                      [...bindActions(actions, item), ...(props.menu?.(item) ?? [])],
                      standard({
                        ...elementTarget(host.querySelector('[data-slot="row-list-target"]')),
                        value: item.value,
                      }),
                    ]}
                  >
                    {(menu) => (
                      <li
                        data-slot="row-list-row"
                        {...menu}
                        {...(link !== undefined && linkedRow(link, i, enter))}
                        // A row of plain text with actions is its own tab stop, for the menu key.
                        {...(offers &&
                          link === undefined &&
                          item.href === undefined &&
                          item.onClick === undefined && { tabIndex: 0 })}
                        className={cn(
                          'rounded-chip focus-ring focus-visible:-outline-offset-2',
                          tracks !== undefined &&
                            'col-span-full grid grid-cols-subgrid items-center',
                          // The surface follows `aria-current`, whoever wrote it: `active` or the
                          // router's link.
                          'has-[>[aria-current]]:bg-accent',
                          // The hover wash is 60% of the table row's step: a row here sits on a card, not on a grid.
                          interactive && 'hover:bg-accent/60 data-open:bg-accent',
                          // A ghost button's hover is the accent surface, invisible on the row's.
                          inline.length > 0 &&
                            cn(
                              tracks === undefined && 'flex',
                              'items-center pe-2 [&_[data-slot=button]]:hover:bg-card',
                            ),
                          link !== undefined && 'data-focused:bg-accent',
                          hairline && HAIRLINE,
                          arrival?.className,
                        )}
                        style={arrival?.style}
                      >
                        <Row
                          item={item}
                          mono={mono}
                          lines={lines}
                          current={keyOf(item) === active}
                          tracks={tracks}
                          phase={resolved.tag === 'stale' ? 'stale' : 'ready'}
                          whole={fit}
                        />
                        {inline.length > 0 && <RowButtons item={item} actions={inline} />}
                      </li>
                    )}
                  </ObjectMenu>
                )
              })}
            </ul>
          </ScrollRegion>
        )}
      </CardPhase>
    </HostTitleContext.Provider>
  )
  return (
    <div
      data-slot="row-list"
      className="@container min-w-0 [:where(&:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:h-full"
    >
      {bare ? (
        <div className={bodyClass} style={bodyStyle}>
          {body}
        </div>
      ) : (
        <Card flush>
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
                  data-slot="row-list-scroll-cue"
                  className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
                >
                  {rowsShown(rows, items.length)}
                </span>
              ) : undefined
            }
          />
          <Inset className={bodyClass} style={bodyStyle}>
            {body}
          </Inset>
        </Card>
      )}
    </div>
  )
}
