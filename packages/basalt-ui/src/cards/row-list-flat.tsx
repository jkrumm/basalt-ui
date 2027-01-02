/**
 * The flat form of `RowList` (`size`): no card, one row in three heights with fixed columns at the
 * right, group heads with a count and a fold, and J, K and the arrows over the rows.
 */
import { useId, useState } from 'react'
import type { ComponentProps, KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import type { Action, CheckedAction, MenuEntry } from '../core/action'
import { cardMenuChunk } from '../core/card-menu-chunk'
import { useChangeHover } from '../core/change-hover'
import { changeRowProps } from '../core/change-row'
import { cn } from '../core/cn'
import { EmptyLine } from '../core/empty-line'
import { HostTitleContext } from '../core/could-not-load'
import { AppLink } from '../core/link'
import { common } from '../core/messages/common'
import { lists } from '../core/messages/lists'
import { useMessages } from '../core/messages/use-messages'
import { ObjectMenu } from '../core/object-menu'
import { itemsEmpty, resolveFrame } from '../core/phase'
import type { FrameState } from '../core/phase'
import { bindActions, elementTarget } from '../core/standard-actions'
import { useStandardActions } from '../core/use-standard-actions'
import { RetryButton } from '../common/retry-button'
import { useRetryLabel } from '../core/retry-label'
import { Avatar } from '../ui/avatar'
import { Photo } from '../ui/photo'
import { Button } from '../ui/button'
import { CardPhase } from '../ui/card'
import type { RowAct, RowListItem } from './row-list'
import { detailClass } from './detail-lines'
import { FlatSkeleton, HEAD, HEADING, HEIGHT, LINE, RULE } from './row-list-flat-box'
import { RowValue } from './row-value'

/** The height of a flat row in px: one line, two lines, or two lines beside a picture. */
export type RowSize = 32 | 48 | 72

/** A run of rows of a flat list under one head, which carries the state and the count. */
export type RowListGroup = {
  /** Identity across renders; defaults to the label. */
  key?: string
  label: string
  /** The figure beside the label. Default: the number of `items`; pass it when they are a part. */
  count?: number
  /** `open` (default) and `closed` draw a fold arrow and start that way; `none` cannot be folded. */
  fold?: 'open' | 'closed' | 'none'
  items: readonly RowListItem[]
}

export type FlatRowListProps = FrameState & {
  /**
   * Draws the flat list: no card, rows of this height, 48 px for a 32 px row with a second line in a
   * narrow box. The second line is a detail, place, seat, act note or a chart under a figure; a
   * coarse pointer keeps 48 px there for every 32 px row. A row whose name or detail may wrap
   * (`labelLines`, `detailLines`) takes this height as its floor and grows past it, at every size.
   */
  size: RowSize
  /** The list's name and its visible heading. Leave it out under a heading that exists. */
  title?: string
  /** The list's name for a screen reader where it has no `title`, under a heading that exists. */
  label?: string | undefined
  /** The heading level of `title`: `3` by default. */
  headingLevel?: 2 | 3 | 4 | undefined
  /** As on the card list: the row open beside the list, by its `key` (its label where it has none). */
  active?: string | null | undefined
  /**
   * What a row offers, listed by its "..." button (shown on hover and focus, always on touch), a
   * right click, a long press and Shift+F10. The same list a `DataTable` takes as `rowActions`.
   */
  actions?: readonly Action<RowListItem>[] | undefined
  /** As on the card list: entries only a menu can draw, built for each row. */
  menu?: ((item: RowListItem) => readonly (MenuEntry | CheckedAction)[]) | undefined
  /** How many rows the loading state draws, at the height of the loaded ones. Default 3. */
  bodyRows?: number
  /** Draw every name in the mono face with tabular figures. */
  mono?: boolean
  subtitle?: never
  icon?: never
  info?: never
  badge?: never
  lines?: never
  separator?: never
  inlineActions?: never
  enterDelay?: never
  focus?: never
} & (
    | { items: readonly RowListItem[]; groups?: never }
    | {
        /** The rows in runs, each under its head, in place of `items`. */
        groups: readonly RowListGroup[]
        items?: never
      }
  )

/** A 32 px row whose narrow box stacks a second line under the first. */
const STACKED = 'h-8 pointer-coarse:h-11 @max-lg:h-12 @max-lg:pointer-coarse:h-12'

/** The facts that move under the name in a narrow box, where their columns are hidden. */
const factsOf = (item: RowListItem): string =>
  [item.place, item.seat, item.actNote].filter((fact) => fact !== undefined).join(' · ')

/** Whether a narrow box has a second line to draw: words under the name, or a chart under a figure. */
const stacks = (item: RowListItem): boolean =>
  Boolean(item.detail) ||
  factsOf(item) !== '' ||
  (item.chart !== undefined && item.value !== undefined)

/** A row that may wrap takes its height as a floor it grows past. */
const GROWS: Record<RowSize, string> = {
  32: 'min-h-8 py-1.5 pointer-coarse:min-h-11 @max-lg:pointer-coarse:min-h-12',
  48: 'min-h-12 py-1.5',
  72: 'min-h-18 py-1.5',
}
const GROWS_STACKED =
  'min-h-8 py-1.5 pointer-coarse:min-h-11 @max-lg:min-h-12 @max-lg:pointer-coarse:min-h-12'

function lineHeight(size: RowSize, item: RowListItem): string {
  const grows =
    item.labelLines !== undefined || (item.detailLines !== undefined && Boolean(item.detail))
  if (size === 32 && stacks(item)) return grows ? GROWS_STACKED : STACKED
  return grows ? GROWS[size] : HEIGHT[size]
}

const TONE_INK = {
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  info: 'text-info',
  accent: 'text-foreground',
  neutral: 'text-muted-foreground',
} as const

const ROW_TINT = { bad: 'bg-bad-tint', warn: 'bg-warn-tint' } as const

/** The name is the row's target and stretches over the whole row; the buttons sit above it. */
const TARGET =
  "block max-w-full border-0 bg-transparent p-0 text-left text-foreground no-underline after:absolute after:inset-0 after:rounded-chip after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring focus-visible:after:outline-solid"

/**
 * Which fixed columns any row of the list fills: a row that leaves one empty keeps its track, and a
 * column no row fills takes no width from the names.
 */
type Tracks = {
  lead: 'picture' | 'text' | 'sign' | undefined
  place: boolean
  seat: boolean
  chart: boolean
  value: boolean
  /** A row makes its sign a button: the lead track holds 44 px under a finger. */
  acted: boolean
  /** The characters of the longest value: the track every row of the list keeps. */
  valueChars: number
}

const tracksOf = (items: readonly RowListItem[], size: RowSize): Tracks => ({
  lead:
    size === 72 && items.some((item) => item.picture !== undefined)
      ? 'picture'
      : items.some((item) => item.lead !== undefined)
        ? 'text'
        : items.some(
              (item) =>
                item.sign !== undefined || item.signAct !== undefined || item.mark !== undefined,
            )
          ? 'sign'
          : undefined,
  place: items.some((item) => item.place !== undefined),
  seat: items.some((item) => item.seat !== undefined),
  chart: items.some((item) => item.chart !== undefined),
  value: items.some((item) => item.value !== undefined),
  acted: items.some((item) => item.signAct !== undefined),
  valueChars: items.reduce((most, item) => Math.max(most, item.value?.length ?? 0), 0),
})

/** The picture, or the words that it could not load and a button that asks for it again. */
function Picture({ src, name }: { src: string; name: string }): ReactElement {
  const t = useMessages(lists)
  const retry = useRetryLabel()
  // Keyed by the address, so a row that takes another picture starts over.
  const [failed, setFailed] = useState<string | null>(null)
  if (failed === src) {
    return (
      <span
        data-slot="row-list-picture-failed"
        className="flex h-14 w-23 flex-col items-center justify-center gap-1 rounded-chip bg-foreground/5 text-xs text-muted-foreground"
      >
        {/* The button is named "Retry" alone, so the words before it say which row. */}
        <span className="sr-only">{name}: </span>
        {t('lists.pictureFailed')}
        <span className="relative z-1 flex">
          {/* A new picture asks again. */}
          <RetryButton label={retry} onClick={() => setFailed(null)} />
        </span>
      </span>
    )
  }
  return (
    <Photo
      src={src}
      alt=""
      fallback="none"
      onFail={() => setFailed(src)}
      className="h-14 w-23 rounded-chip bg-foreground/5 [&_img]:object-left-top"
    />
  )
}

/** The lead column's width, and where what stands under a row begins: under the name. */
const LEAD_WIDTH = { picture: 'w-23', text: 'w-7', sign: 'w-4' } as const
const BELOW_INSET = { picture: 'ps-28', text: 'ps-12', sign: 'ps-9' } as const

function Lead({
  item,
  lead,
  rowName,
  wide,
}: {
  item: RowListItem
  lead: keyof typeof LEAD_WIDTH
  /** A row of the list has a sign button. */
  wide: boolean
  /** The id of the row's name, which follows the act's name in the button's accessible name. */
  rowName: string
}): ReactElement {
  const id = useId()
  const box = cn(
    'flex shrink-0 items-center justify-center',
    LEAD_WIDTH[lead],
    wide && lead !== 'picture' && 'pointer-coarse:w-11',
  )
  const sign = item.sign
  const act = item.signAct
  // First: an act is never dropped, so it stands where a picture or lead would.
  if (act !== undefined) {
    const Icon = act.icon
    return (
      <span
        data-slot="row-list-sign"
        className={cn(box, 'relative h-4', TONE_INK[sign?.tone ?? 'neutral'])}
      >
        {sign !== undefined && <span className="sr-only">{sign.label}</span>}
        {/* Out of the flow and above the row's target: the columns stay, a press does not open. */}
        <button
          type="button"
          id={id}
          aria-label={act.label}
          aria-labelledby={`${id} ${rowName}`}
          data-slot="row-list-sign-act"
          onClick={act.onPress}
          className="absolute top-1/2 left-1/2 z-1 flex size-6 -translate-1/2 items-center justify-center rounded-chip border-0 bg-transparent p-0 text-inherit hover:bg-accent focus-ring pointer-coarse:size-11"
        >
          <Icon aria-hidden="true" size={16} />
        </button>
      </span>
    )
  }
  if (lead === 'picture' && item.picture !== undefined) {
    return (
      <span data-slot="row-list-picture" className={box}>
        <Picture src={item.picture} name={item.label} />
      </span>
    )
  }
  if (item.lead !== undefined) {
    return (
      <span
        data-slot="row-list-lead"
        className={cn(box, 'justify-end truncate text-xs text-muted-foreground tabular-nums')}
      >
        {item.lead}
      </span>
    )
  }
  if (sign !== undefined) {
    const Icon = sign.icon
    return (
      <span data-slot="row-list-sign" className={cn(box, TONE_INK[sign.tone ?? 'neutral'])}>
        <Icon aria-hidden="true" size={16} />
        <span className="sr-only">{sign.label}</span>
      </span>
    )
  }
  return (
    <span className={box}>
      {item.mark !== undefined && (
        <Avatar
          name={item.label}
          {...(item.mark.src !== undefined && { src: item.mark.src })}
          {...(item.mark.icon !== undefined && { icon: item.mark.icon })}
          size="sm"
          shape="object"
          aria-hidden="true"
          className="size-4"
        />
      )}
    </span>
  )
}

/** Calls the chart slot as a component, so a throw lands in the list's boundary. */
function RowChart({
  chart,
  stale,
}: {
  chart: NonNullable<RowListItem['chart']>
  stale: boolean
}): ReactNode {
  return chart({ height: 20, phase: stale ? 'stale' : 'ready' })
}

/** The row's "..." button: it opens the row's own menu at the button. */
function MoreButton({ name }: { name: string }): ReactElement {
  const t = useMessages(common)
  return (
    <span
      data-slot="row-list-more"
      className="absolute end-2 top-1/2 z-1 flex w-7 -translate-y-1/2 justify-center opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 pointer-coarse:opacity-100"
    >
      <Button
        variant="ghost"
        size="sm"
        shape="icon"
        // The touch margin would push the button out of its slot; its hit area stays.
        className="pointer-coarse:mx-0"
        // The menu key on the focused row is the keyboard's way in.
        tabIndex={-1}
        aria-label={t('common.actionsFor', name)}
        aria-haspopup="menu"
        onClick={(event) => {
          event.stopPropagation()
          const at = event.currentTarget.getBoundingClientRect()
          event.currentTarget.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: at.left,
              clientY: at.bottom,
            }),
          )
        }}
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="8" r="1.4" />
          <circle cx="8" cy="8" r="1.4" />
          <circle cx="13" cy="8" r="1.4" />
        </svg>
      </Button>
    </span>
  )
}

/** A button of a row that asks for an act, a fault first of all. */
function ActButton({
  act,
  quiet,
  rowName,
}: {
  act: RowAct
  quiet?: boolean
  /** The id of the row's name, which follows the button's word in its accessible name. */
  rowName: string
}): ReactElement {
  const id = useId()
  return (
    <span data-slot="row-list-act" className="relative z-1 flex shrink-0">
      <Button
        variant={quiet === true ? 'ghost' : 'secondary'}
        size="sm"
        id={id}
        aria-labelledby={`${id} ${rowName}`}
        {...(act.disabled === true && { disabled: true })}
        {...('href' in act ? { render: <AppLink href={act.href} /> } : { onClick: act.onClick })}
      >
        {act.label}
      </Button>
    </span>
  )
}

type FlatRowProps = {
  item: RowListItem
  size: RowSize
  tracks: Tracks
  mono: boolean
  current: boolean
  /** The roving tab stop of the list. */
  tabbed: boolean
  /** The row has a menu. */
  offers: boolean
  stale: boolean
  onFocus: () => void
}

/** A button row's tooltip trigger stands above the target, so the click and its keys are handed on. */
function openRow(event: MouseEvent<HTMLSpanElement>): void {
  event.currentTarget
    .closest('[data-slot="row-list-line"]')
    ?.querySelector('[data-slot="row-list-target"]')
    ?.dispatchEvent(new window.MouseEvent('click', event.nativeEvent))
}

/**
 * A value with a tooltip stands above the row's target to be hovered. On a link row it is the same
 * link again, so a modifier or a middle click stays the browser's.
 */
function TipValue({ item, value }: { item: RowListItem; value: string }): ReactElement {
  const full = item.valueTooltip
  const figure = (
    <RowValue
      value={value}
      full={full}
      slot="row-list-value-text"
      {...(item.href === undefined && { className: 'z-1', onClick: openRow })}
    />
  )
  if (item.href === undefined) return figure
  return (
    <>
      {/* The words are read here: the second link is for the pointer alone. */}
      <span className="sr-only">{`${value}, ${full}`}</span>
      <AppLink
        href={item.href}
        {...(item.onClick !== undefined && { onClick: item.onClick })}
        tabIndex={-1}
        aria-hidden="true"
        className="relative z-1 text-faint no-underline"
      >
        {figure}
      </AppLink>
    </>
  )
}

/** A `cond && <Form />` that is off leaves no empty box under the row. */
const hasBelow = (item: RowListItem): boolean =>
  item.below !== undefined && item.below !== null && typeof item.below !== 'boolean'

function FlatRow(props: FlatRowProps): ReactElement {
  const { item, size, tracks, mono, current, tabbed, offers, stale, onFocus } = props
  // A row of a change is a stop with nothing to press: the keyboard lights it like the pointer.
  const reachable =
    offers || item.change !== undefined || item.href !== undefined || item.onClick !== undefined
  // A fault row says it with its tint; its words stay quiet.
  const stuck = item.sign?.tone === 'warn' && item.tone === undefined
  const nameId = useId()
  const nameClass =
    item.labelLines === undefined
      ? 'block truncate'
      : cn(item.labelLines === 'all' && 'block', detailClass(item.labelLines), 'wrap-break-word')
  const wraps = item.detailLines !== undefined
  const name = (
    <span
      id={nameId}
      className={cn(
        nameClass,
        'text-sm',
        mono && 'font-mono tabular-nums',
        item.fresh === true && 'font-semibold',
      )}
    >
      {item.label}
    </span>
  )
  const target = {
    'data-slot': 'row-list-target',
    ...(reachable && { 'data-row-focus': '', tabIndex: tabbed ? 0 : -1, onFocus }),
    'aria-current': current ? ('true' as const) : undefined,
    title: item.label,
  }
  const facts = factsOf(item)
  return (
    <>
      {tracks.lead !== undefined && (
        <Lead item={item} lead={tracks.lead} rowName={nameId} wide={tracks.acted} />
      )}
      {/* The button shares the flexible area, so a row that has one keeps its columns where the others are. */}
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          data-slot="row-list-main"
          className={cn(
            'flex min-w-0 flex-1',
            size === 32
              ? 'items-baseline gap-3 @max-lg:flex-col @max-lg:items-stretch @max-lg:gap-0'
              : 'flex-col',
          )}
        >
          <span data-slot="row-list-label" className="block max-w-full min-w-0">
            {item.href !== undefined ? (
              <AppLink
                {...target}
                href={item.href}
                {...(item.onClick !== undefined && { onClick: item.onClick })}
                className={TARGET}
              >
                {name}
              </AppLink>
            ) : item.onClick !== undefined ? (
              <button {...target} type="button" onClick={item.onClick} className={TARGET}>
                {name}
              </button>
            ) : (
              <span {...target} className={TARGET}>
                {name}
              </span>
            )}
          </span>
          <span
            data-slot="row-list-detail"
            className={cn(
              'flex min-w-0 gap-1 text-xs',
              stuck ? 'text-warn' : 'text-faint',
              size === 32 && 'flex-[1_1_0] @max-lg:flex-none',
              // A wrapped detail would take the whole line from the facts, so they go under it.
              wraps && '@max-lg:flex-col @max-lg:gap-0',
            )}
          >
            <span
              className={cn('min-w-0', detailClass(item.detailLines), wraps && 'wrap-break-word')}
              {...(wraps && { title: item.detail })}
            >
              {item.detail}
            </span>
            {facts !== '' && (
              // Stacked, the detail keeps the line and the facts give way: the shrink factor is so
              // large that a detail loses no pixel while the facts still have one.
              <span className="hidden min-w-0 shrink-[999999] truncate text-faint @max-lg:inline">
                {item.detail === undefined || wraps ? facts : `· ${facts}`}
              </span>
            )}
          </span>
        </span>
        {item.actNote !== undefined && (
          <span
            data-slot="row-list-act-note"
            className="shrink-0 text-xs text-muted-foreground @max-lg:hidden"
          >
            {item.actNote}
          </span>
        )}
        {item.act !== undefined && <ActButton act={item.act} rowName={nameId} />}
        {item.secondAct !== undefined && <ActButton act={item.secondAct} rowName={nameId} quiet />}
      </span>
      {tracks.place && (
        <span
          data-slot="row-list-place"
          className="w-28 shrink-0 truncate text-xs text-muted-foreground @max-lg:hidden"
        >
          {item.place}
        </span>
      )}
      {tracks.seat && (
        <span
          data-slot="row-list-seat"
          className="w-26 shrink-0 truncate text-xs text-faint @max-lg:hidden"
        >
          {item.seat}
        </span>
      )}
      {(tracks.chart || tracks.value) && (
        // In a narrow box the chart stands under its figure, so it takes no width from the name.
        <span className="flex shrink-0 items-center gap-3 @max-lg:flex-col-reverse @max-lg:items-end @max-lg:gap-0">
          {tracks.chart && (
            <span
              data-slot="row-list-chart"
              className={cn(
                'flex h-5 w-18 shrink-0 items-center overflow-clip *:w-full @max-lg:w-14',
                // Empty, it would still push the figure of a 32 px row off the middle.
                size === 32 &&
                  tracks.value &&
                  item.chart === undefined &&
                  '@max-lg:pointer-fine:hidden',
              )}
            >
              {item.chart !== undefined && <RowChart chart={item.chart} stale={stale} />}
            </span>
          )}
          {tracks.value && (
            // A figure wider than 56 px widens the track of every row and takes the room from the
            // names, up to the cap: past it the figure is cut, so a name always keeps its room.
            <span
              data-slot="row-list-value"
              className={cn(
                'block shrink-0 truncate text-right text-xs text-faint tabular-nums [--row-value-cap:40cqi]',
                // Beside their own columns, which show from 512 px, the figure gets half of that.
                (tracks.place || tracks.seat) && '@lg:[--row-value-cap:20cqi]',
              )}
              // Inline, so a length computed per list costs no rule in the stylesheet.
              style={{
                minWidth: `min(max(3.5rem, ${tracks.valueChars}ch), var(--row-value-cap))`,
                maxWidth: 'var(--row-value-cap)',
              }}
            >
              {item.value !== undefined && item.valueTooltip !== undefined ? (
                <TipValue item={item} value={item.value} />
              ) : (
                item.value
              )}
            </span>
          )}
        </span>
      )}
      {offers && <MoreButton name={item.label} />}
    </>
  )
}

/** The row's element: a row of a change lights with that change's marks. */
function ChangeItem({
  change,
  ...props
}: ComponentProps<'li'> & { change: string | undefined }): ReactElement {
  const hover = useChangeHover(change)
  return <li {...props} {...(change !== undefined && changeRowProps(hover, props))} />
}

/** The head of a group: the state and the count, so no row repeats them. */
function GroupHead({
  group,
  open,
  onToggle,
}: {
  group: RowListGroup
  open: boolean
  onToggle: () => void
}): ReactElement {
  const words = (
    <>
      <span className="truncate font-semibold text-foreground">{group.label}</span>
      <span data-slot="row-list-group-count" className="text-faint tabular-nums">
        {group.count ?? group.items.length}
      </span>
    </>
  )
  if (group.fold === 'none') {
    return (
      <div data-slot="row-list-group" className={HEAD}>
        {words}
      </div>
    )
  }
  return (
    <button
      data-slot="row-list-group"
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cn(HEAD, 'rounded-chip border-0 bg-transparent p-0 text-left focus-ring')}
    >
      <svg
        viewBox="0 0 16 16"
        className={cn('size-3.5 shrink-0 text-faint', open && 'rotate-90')}
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path d="M6 4l4 4-4 4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {words}
    </button>
  )
}

/** The key that moves the focus, J and K beside the arrows. */
const STEP: Record<string, 'next' | 'previous' | 'first' | 'last'> = {
  j: 'next',
  ArrowDown: 'next',
  k: 'previous',
  ArrowUp: 'previous',
  Home: 'first',
  End: 'last',
}

function onStepKey(event: KeyboardEvent<HTMLDivElement>): void {
  const step = STEP[event.key]
  if (step === undefined || event.defaultPrevented) return
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-row-focus]')]
  const at = rows.indexOf(event.target as HTMLElement)
  if (at === -1) return
  event.preventDefault()
  const to =
    step === 'first'
      ? 0
      : step === 'last'
        ? rows.length - 1
        : Math.min(rows.length - 1, Math.max(0, at + (step === 'next' ? 1 : -1)))
  rows[to]?.focus()
}

export function FlatRowList(props: FlatRowListProps & { noRows: string }): ReactElement {
  const { size, title, phase, empty, active, menu } = props
  const name = title ?? props.label
  const actions = props.actions ?? []
  const standard = useStandardActions()
  const Heading = `h${props.headingLevel ?? 3}` as const
  const grouped = props.groups !== undefined
  const groups: readonly RowListGroup[] = props.groups ?? [
    { label: '', fold: 'none', items: props.items },
  ]
  const all = groups.flatMap((group) => group.items)
  const [folds, setFolds] = useState<Readonly<Record<string, boolean>>>({})
  const isOpen = (group: RowListGroup): boolean =>
    group.fold === 'none' || (folds[group.key ?? group.label] ?? group.fold !== 'closed')
  const offersOf = (item: RowListItem): boolean =>
    actions.length > 0 || (menu?.(item).length ?? 0) > 0
  const rowId = (group: RowListGroup, item: RowListItem, i: number): string =>
    `${group.key ?? group.label}/${item.key ?? `${item.label}-${i}`}`
  // The list is one tab stop: the row focused last, else the first that can take the focus.
  const [focused, setFocused] = useState<string | null>(null)
  const reachable = groups
    .filter(isOpen)
    .flatMap((group) =>
      group.items.flatMap((item, i) =>
        item.change !== undefined ||
        item.href !== undefined ||
        item.onClick !== undefined ||
        offersOf(item)
          ? [rowId(group, item, i)]
          : [],
      ),
    )
  const tabStop = focused !== null && reachable.includes(focused) ? focused : reachable[0]
  const tracks = tracksOf(all, size)

  const emptyState = itemsEmpty(empty, all.length === 0, props.noRows)
  const resolved = resolveFrame({ phase, empty: emptyState }, 'RowList')

  const rows = (group: RowListGroup): ReactElement => (
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- `list-style: none` makes Safari drop the role
    <ul role="list" aria-label={grouped ? group.label : name} className="-mx-2 my-0 list-none p-0">
      {group.items.map((item, i) => {
        const id = rowId(group, item, i)
        const offers = offersOf(item)
        const interactive = offers || item.href !== undefined || item.onClick !== undefined
        return (
          <ObjectMenu
            key={id}
            enabled={interactive}
            {...(menu !== undefined && { chunk: cardMenuChunk })}
            groups={({ host }) => [
              [...bindActions(actions, item), ...(menu?.(item) ?? [])],
              standard({
                ...elementTarget(host.querySelector('[data-slot="row-list-target"]')),
                value: item.value,
              }),
            ]}
          >
            {(trigger) => (
              <ChangeItem
                change={item.change}
                {...item.data}
                data-slot="row-list-row"
                {...trigger}
                className={cn(
                  RULE,
                  'group/row rounded-chip',
                  'has-[[aria-current]]:bg-accent',
                  item.tone !== undefined && ROW_TINT[item.tone],
                  interactive && 'hover:bg-accent/60 data-open:bg-accent',
                  item.change !== undefined && 'data-lit:bg-accent/60',
                )}
              >
                <div data-slot="row-list-line" className={cn(LINE, lineHeight(size, item))}>
                  <FlatRow
                    item={item}
                    size={size}
                    tracks={tracks}
                    mono={props.mono ?? false}
                    current={(item.key ?? item.label) === active}
                    tabbed={id === tabStop}
                    offers={offers}
                    stale={resolved.tag === 'stale'}
                    onFocus={() => setFocused(id)}
                  />
                </div>
                {hasBelow(item) && (
                  <div
                    data-slot="row-list-below"
                    className={cn(
                      'min-w-0 pe-2 pb-2',
                      tracks.lead === undefined ? 'ps-2' : BELOW_INSET[tracks.lead],
                      tracks.acted && tracks.lead !== 'picture' && 'pointer-coarse:ps-16',
                    )}
                  >
                    {item.below}
                  </div>
                )}
              </ChangeItem>
            )}
          </ObjectMenu>
        )
      })}
    </ul>
  )

  return (
    <div
      data-slot="row-list"
      data-size={size}
      // The groups name their own lists; a list with no heading names the whole of them here.
      {...(grouped &&
        title === undefined &&
        props.label !== undefined && { role: 'group', 'aria-label': props.label })}
      className="@container min-w-0"
    >
      {title !== undefined && <Heading className={HEADING}>{title}</Heading>}
      {resolved.tag === 'empty' ? (
        <div data-slot="card-phase" data-phase="empty">
          <EmptyLine {...resolved.empty} />
        </div>
      ) : (
        <HostTitleContext.Provider value={name}>
          <CardPhase
            phase={phase}
            empty={emptyState}
            arms="line"
            skeleton={<FlatSkeleton rows={props.bodyRows ?? 3} size={size} grouped={grouped} />}
            className="min-h-8"
          >
            {() => (
              // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- J, K and the arrows move between the rows' own focus stops
              <div onKeyDown={onStepKey}>
                {grouped
                  ? groups.map((group) => {
                      const id = group.key ?? group.label
                      const open = isOpen(group)
                      return (
                        <div key={id} className="not-first:mt-4">
                          <GroupHead
                            group={group}
                            open={open}
                            onToggle={() => setFolds((was) => ({ ...was, [id]: !open }))}
                          />
                          {open && rows(group)}
                        </div>
                      )
                    })
                  : rows(groups[0] as RowListGroup)}
              </div>
            )}
          </CardPhase>
        </HostTitleContext.Provider>
      )}
    </div>
  )
}
