/**
 * `MailList`: a mailbox's list pane. Rows of sender, subject and snippet under sticky period headers
 * (Today, Yesterday, This week, Earlier this month, then months and years, read by `periodOf`),
 * windowed by the `VirtualList` the app passes, with a selection the caller owns and a floating bulk bar at its foot.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { useCoarsePointer } from '../common/use-media-query'
import { actionEnabled, actionReason } from '../core/action'
import { REASON_BUTTON, ReasonTip } from '../core/reason-tip'
import { useActionRunScope } from '../core/action-run'
import type { Action } from '../core/action'
import type {
  ComponentType,
  FocusEvent,
  KeyboardEvent,
  ReactElement,
  ReactNode,
  TouchEvent,
} from 'react'
import { cn } from '../core/cn'
import { readLabel } from '../core/label'
import { useFormat } from '../core/format'
import { lists } from '../core/messages/lists'
import { ObjectMenu } from '../core/object-menu'
import { useStandardActions } from '../core/use-standard-actions'
import type { ObjectMenuTrigger } from '../core/object-menu'
import { bindActions, elementTarget } from '../core/standard-actions'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { itemsEmpty } from '../core/phase'
import type { FrameState } from '../core/phase'
import { useIntl } from '../core/provider-props'
import type { IconComponent, VirtualLike, LinkHref, Tone } from '../core/ports'
import { Avatar } from '../ui/avatar'
import type { AvatarEntry } from '../ui/avatar'
import { Button } from '../ui/button'
import { HostTitleContext } from '../core/could-not-load'
import { CardPhase } from '../ui/card'
import { Checkbox } from '../ui/checkbox'
import { EntityChip } from '../ui/entity'
import type { EntityAvatar } from '../ui/entity'
import { groupByDay, isInstant, periodOf, toInstant } from './event-list-model'
import { usePeriodLabel } from './period-label'

/** An entry as `Avatar` props: absent keys stay absent. */
export const faceOf = (entry: AvatarEntry): AvatarEntry => ({
  name: entry.name,
  ...(entry.src !== undefined && { src: entry.src }),
  ...(entry.icon !== undefined && { icon: entry.icon }),
})

/** Who sent it: a face, and the organisation as a badge on the face's corner where it is known. */
export type MailSender = AvatarEntry & {
  /**
   * The sender text where it says more than the name (`To Vera Lind`): printed in the row and in its
   * accessible name. The face keeps `name`. Without it the row prints `name`.
   */
  label?: string | undefined
  /** The sender's organisation: a small square on the avatar's corner. */
  org?: AvatarEntry | undefined
}

/** One conversation in the list. */
export type MailItem = {
  /** Unique and stable: the row's identity across renders and in the selection. */
  id: string
  from: MailSender
  subject: string
  /** The opening words of the latest message, one line. */
  snippet: string
  /** When the latest message arrived; it files the row under its period. */
  at: Date | number
  /** Draws the unread dot and sets sender and subject in the heavier weight. */
  unread?: boolean | undefined
  /** Sets sender and subject in the heavier weight with no dot, for a row that is not unread but must stand out. */
  strong?: boolean | undefined
  starred?: boolean | undefined
  /** Messages in the conversation, printed after the sender from 2. */
  count?: number | undefined
  /** Draws a paperclip after the snippet. */
  attachments?: boolean | undefined
  /** The record the mail is about, as a chip on a fourth line: a purchase order, a supplier. */
  entity?: { label: string; href?: LinkHref; avatar?: EntityAvatar } | undefined
}

/** A row action, shown as an icon button in a small cluster on the row while it is hovered or holds focus. */
type MailRowAction = Extract<Action<MailItem>, { run: unknown }> & { icon: IconComponent }

/** One swipe side: an id in `actions`, or the id with the tone its underlay is drawn in. */
type MailSwipeSide = string | { action: string; tone?: Tone | undefined }

export type MailListProps = FrameState & {
  /** Names the list for assistive tech: the folder (`Inbox`). */
  label: string
  /** Newest first, as the caller sorts them: the list never re-sorts, it groups runs by period. */
  items: readonly MailItem[]
  /** The reading time the period headers are read against; the caller's, so server and client agree. */
  now: Date | number
  /** The first day of the week for the This week header, 0 for Sunday. Default 1, Monday. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  /**
   * Files each row under a group, replacing the period headers: a run of rows with one `id` shares
   * one sticky header (the label and the run's count). The caller sorts, so a group's rows sit together.
   */
  groupOf?: ((item: MailItem) => { id: string; label: string }) | undefined
  /** More mail exists past `items`: a skeleton row ends the list and `onLoadMore` is asked. */
  hasMore?: boolean | undefined
  /** Called once per page, when the window nears the end of the loaded rows. */
  onLoadMore?: (() => void) | undefined
  /** `compact` is one 40 px line (sender, subject, snippet, time). A coarse pointer keeps `regular`. Default `regular`. */
  density?: 'regular' | 'compact' | undefined
  /**
   * Touch swipes on a row, each naming an id in `actions`: `start` runs when the row is dragged
   * toward the end side, `end` toward the start side (logical, so right-to-left mirrors). It fires
   * past 40 % of the row's width. `{ action, tone: 'good' }` draws that side's underlay, seen only
   * while the row is dragged, in a status tone; a bare id draws it neutral.
   */
  swipe?: { start?: MailSwipeSide | undefined; end?: MailSwipeSide | undefined } | undefined
  /** The id shown in the reader: its row is marked current. */
  active?: string | null | undefined
  /** A click, Enter or Space on a row. */
  onActiveChange: (id: string) => void
  /**
   * The selected ids. Read with `onSelectedChange`: without it the list has no selection, no row
   * checkbox, no `x` key and no `bulk`.
   */
  selected?: readonly string[] | undefined
  /** Makes the selection. While any is selected every row shows its checkbox; omit it for a read-only list. */
  onSelectedChange?: ((ids: readonly string[]) => void) | undefined
  /** The word the unread mark carries in a row's accessible name, in place of "Unread". */
  unreadLabel?: string | undefined
  /** Draws the star as a button. Without it a starred row shows the star as a mark. */
  onStar?: ((item: MailItem, starred: boolean) => void) | undefined
  /** At most three actions on the hovered or focused row (archive, mark unread). */
  actions?: readonly MailRowAction[] | undefined
  /**
   * The window the rows render through: `VirtualList` from `basalt-ui/ui/virtual-list`, passed in so
   * `./cards` needs no virtual peer. It keeps every period header mounted, so the one above the top
   * edge still sticks: the list passes `keepIndex` as an array, which `VirtualList` takes and a
   * stand-in written to the port's single index must take too.
   */
  virtual: VirtualLike
  /** What the selection can do, drawn floating at the list's foot while any row is selected: a `BulkBar` from `basalt-ui/table` in its list form. */
  bulk?: ReactNode
}

/** Header and row heights in px: fixed, so the window positions every row without measuring. */
const HEADER_H = 32
const ROW_H = 80
const ROW_CHIP_H = 112
const ROW_COMPACT_H = 40
/** The share of a row's width a swipe must pass to run its action. */
const SWIPE_FIRE = 0.4
/** Pixels of sideways travel that make a touch a swipe, and of vertical travel that make it a scroll. */
const SWIPE_SLOP = 10

/** A swipe side as the row draws it. */
type SwipeSide = { action: MailRowAction; tone?: Tone | undefined }

/** The underlay of a toned swipe side: its tint while pulled, a stronger fill once it will fire. */
const UNDERLAY_TONE: Readonly<Record<Tone, string>> = {
  neutral: 'bg-accent data-armed:bg-foreground/15',
  accent: 'bg-brand/10 data-armed:bg-brand/25',
  good: 'bg-good-tint data-armed:bg-good/30 [&>svg]:text-good',
  warn: 'bg-warn-tint data-armed:bg-warn/30 [&>svg]:text-warn',
  bad: 'bg-bad-tint data-armed:bg-bad/30 [&>svg]:text-bad',
  info: 'bg-info-tint data-armed:bg-info/30 [&>svg]:text-info',
}

type Entry =
  | { kind: 'header'; id: string; label: string; count: number }
  | { kind: 'row'; item: MailItem }
  | { kind: 'more' }

function StarGlyph({ filled }: { filled: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn('size-3.5', filled ? 'fill-warn text-warn' : 'fill-none')}
      aria-hidden="true"
    >
      <path
        d="M8 1.75l1.93 3.9 4.3.63-3.11 3.03.73 4.29L8 11.57l-3.85 2.03.73-4.29-3.11-3.03 4.3-.63z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ClipGlyph({ label }: { label: string }): ReactElement {
  return (
    <>
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M13 7.5l-5.2 5.2a3.2 3.2 0 01-4.5-4.5L8.6 2.9a2.1 2.1 0 013 3L6.3 11.2a1 1 0 01-1.5-1.5L9.5 5"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </>
  )
}

type RowProps = {
  item: MailItem
  current: boolean
  checked: boolean
  time: string
  unreadWord: string
  onOpen: (id: string) => void
  onToggle?: ((id: string) => void) | undefined
  onStar: MailListProps['onStar']
  actions: readonly MailRowAction[]
  compact: boolean
  /** Extends the selection from the last toggled row to this one. */
  onRange?: ((id: string) => void) | undefined
  swipe?: { start?: SwipeSide | undefined; end?: SwipeSide | undefined } | undefined
}

function MailRow({
  item,
  current,
  checked,
  time,
  unreadWord,
  onOpen,
  onToggle,
  onStar,
  actions,
  compact,
  onRange,
  swipe,
  menu,
}: RowProps & { menu: ObjectMenuTrigger }): ReactElement {
  const [drag, setDrag] = useState(0)
  const gesture = useRef<{
    x: number
    y: number
    width: number
    dir: 1 | -1
    live: boolean
  } | null>(null)
  const swiping = swipe !== undefined && (swipe.start !== undefined || swipe.end !== undefined)
  const { run, dialog } = useActionRunScope()
  // No travel is no side: a resting row pulls nothing.
  const sideOf = (logical: number): SwipeSide | undefined => {
    if (logical === 0) return undefined
    return logical > 0 ? swipe?.start : swipe?.end
  }
  const swipeHandlers = swiping
    ? {
        onTouchStart: (event: TouchEvent<HTMLDivElement>) => {
          menu.onTouchStart?.(event)
          const touch = event.touches[0]
          gesture.current =
            event.touches.length === 1 && touch !== undefined
              ? {
                  x: touch.clientX,
                  y: touch.clientY,
                  width: event.currentTarget.getBoundingClientRect().width,
                  dir: getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1,
                  live: false,
                }
              : null
        },
        onTouchMove: (event: TouchEvent<HTMLDivElement>) => {
          menu.onTouchMove?.(event)
          const g = gesture.current
          const touch = event.touches[0]
          if (g === null || touch === undefined) return
          const dx = touch.clientX - g.x
          if (!g.live) {
            if (
              Math.abs(touch.clientY - g.y) > SWIPE_SLOP &&
              Math.abs(dx) < Math.abs(touch.clientY - g.y)
            ) {
              gesture.current = null
              return
            }
            if (Math.abs(dx) <= SWIPE_SLOP) return
            // A swipe is not a press: the long-press menu must not open under the finger.
            g.live = true
            menu.onTouchCancel?.()
          }
          const logical = dx * g.dir
          setDrag(sideOf(logical) === undefined ? 0 : logical)
        },
        onTouchEnd: (event: TouchEvent<HTMLDivElement>) => {
          menu.onTouchEnd?.(event)
          const g = gesture.current
          gesture.current = null
          if (g === null || !g.live) return
          // The tap after a swipe is not a click on the row.
          event.preventDefault()
          const action = sideOf(drag)?.action
          setDrag(0)
          if (
            action !== undefined &&
            g.width > 0 &&
            Math.abs(drag) >= g.width * SWIPE_FIRE &&
            actionEnabled(action, item)
          )
            run(action, item)
        },
        onTouchCancel: () => {
          menu.onTouchCancel?.()
          gesture.current = null
          setDrag(0)
        },
      }
    : {}
  const pulled = sideOf(drag)
  const pulledReason = pulled === undefined ? undefined : actionReason(pulled.action, item)
  const t = useMessages(lists, common)
  const numbers = useFormat()
  const { locale } = useIntl()
  const unread = item.unread === true
  const heavy = unread || item.strong === true
  const starred = item.starred === true
  const sender = item.from.label || item.from.name
  const name = `${unread ? `${unreadWord}, ` : ''}${sender}, ${item.subject}`
  const timeNode = (
    <span
      className={cn(
        'shrink-0 text-xs text-muted-foreground tabular-nums',
        !compact && 'ms-auto',
        actions.length > 0 && 'group-focus-within/row:invisible group-hover/row:invisible',
      )}
    >
      {time}
    </span>
  )
  const row = (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a windowed row among spacer divs, which an li cannot sit beside
      role="listitem"
      data-slot="mail-row"
      data-density={compact ? 'compact' : undefined}
      data-unread={unread ? '' : undefined}
      data-current={current ? '' : undefined}
      data-checked={checked ? '' : undefined}
      {...menu}
      {...swipeHandlers}
      style={
        drag === 0
          ? undefined
          : { transform: `translateX(${drag * (gesture.current?.dir ?? 1)}px)` }
      }
      className={cn(
        'group/row relative flex gap-3 border-b border-border px-4 transition-colors duration-fast data-open:bg-accent motion-reduce:transition-none',
        'hover:bg-accent/60 data-checked:bg-accent/60 data-current:bg-accent',
        swiping && 'touch-pan-y',
        swiping && drag !== 0 && 'bg-surface transition-none',
        compact ? 'h-10 items-center' : cn('py-3', item.entity === undefined ? 'h-20' : 'h-28'),
      )}
    >
      <button
        type="button"
        data-mail-open={item.id}
        aria-label={name}
        aria-current={current ? 'true' : undefined}
        onClick={(event) => {
          if (event.shiftKey && onRange !== undefined) onRange(item.id)
          else onOpen(item.id)
        }}
        className="absolute inset-0 border-0 bg-transparent p-0 focus-ring focus-visible:-outline-offset-2"
      />
      {unread && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute start-1 flex items-center',
            compact ? 'top-0 h-10' : 'top-3 h-5',
          )}
        >
          <span data-slot="mail-unread" className="size-2 rounded-full bg-brand" />
        </span>
      )}
      <span className="relative size-7 shrink-0">
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none',
            onToggle !== undefined &&
              'group-focus-within/row:invisible group-hover/row:invisible group-data-selecting/mail:invisible',
          )}
        >
          <Avatar {...faceOf(item.from)} aria-hidden="true" />
          {item.from.org !== undefined && (
            <Avatar
              {...faceOf(item.from.org)}
              shape="object"
              size="xs"
              aria-hidden="true"
              className="absolute -end-1.5 -bottom-1.5 ring-2 ring-surface"
            />
          )}
        </span>
        {onToggle !== undefined && (
          <span
            onClickCapture={(event) => {
              if (!event.shiftKey || onRange === undefined) return
              event.preventDefault()
              event.stopPropagation()
              onRange(item.id)
            }}
            className="invisible absolute inset-0 z-1 flex items-center justify-center group-focus-within/row:visible group-hover/row:visible group-data-selecting/mail:visible"
          >
            <Checkbox
              checked={checked}
              onCheckedChange={() => onToggle?.(item.id)}
              aria-label={t('common.selectNamed', item.subject)}
            />
          </span>
        )}
      </span>
      <span
        className={cn(
          'pointer-events-none flex min-w-0 flex-1',
          compact ? 'items-center gap-3' : 'flex-col',
        )}
      >
        <span
          className={cn(
            'flex min-w-0 items-center gap-1.5',
            compact ? 'w-40 shrink-0' : 'h-5 shrink-0',
          )}
        >
          <span
            data-slot="mail-sender"
            data-shot-cut="a row holds one line"
            className={cn(
              'min-w-0 truncate text-sm',
              heavy ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            {sender}
          </span>
          {item.count !== undefined && item.count > 1 && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {numbers.number(item.count)}
            </span>
          )}
          {onStar !== undefined ? (
            <Button
              variant="ghost"
              size="sm"
              shape="icon"
              aria-label={starred ? t('lists.mailUnstar') : t('lists.mailStar')}
              aria-pressed={starred}
              onClick={() => onStar(item, !starred)}
              className={cn(
                'pointer-events-auto relative z-1 -my-1 text-muted-foreground',
                !starred &&
                  'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100',
              )}
            >
              <StarGlyph filled={starred} />
            </Button>
          ) : (
            starred && <StarGlyph filled />
          )}
          {!compact && timeNode}
        </span>
        <span
          data-slot="mail-subject"
          data-shot-cut="a row holds one line"
          className={cn(
            'truncate text-sm',
            compact ? 'max-w-2/5 shrink-0' : 'h-5 shrink-0',
            heavy ? 'font-medium text-foreground' : 'text-foreground/80',
          )}
        >
          {item.subject}
        </span>
        <span
          className={cn(
            'flex min-w-0 items-center gap-1 text-xs text-muted-foreground',
            compact ? 'flex-1' : 'h-4 shrink-0',
          )}
        >
          <span className="min-w-0 truncate" data-shot-cut="a row holds one line">
            {item.snippet}
          </span>
          {item.attachments === true && <ClipGlyph label={t('lists.mailAttachment')} />}
        </span>
        {compact && timeNode}
        {!compact && item.entity !== undefined && (
          <span className="pointer-events-auto relative z-1 mt-1 flex min-w-0 shrink-0">
            <EntityChip
              label={item.entity.label}
              {...(item.entity.href !== undefined && { href: item.entity.href })}
              {...(item.entity.avatar !== undefined && { avatar: item.entity.avatar })}
              className="max-w-full"
            />
          </span>
        )}
      </span>
      {actions.length > 0 && (
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a cluster of three buttons, no toolbar keys of its own
          role="group"
          aria-label={t('lists.mailActions')}
          data-slot="mail-row-actions"
          className={cn(
            'invisible absolute end-3 z-1 flex gap-0.5 rounded-ctrl border border-border bg-popover p-0.5 shadow-raised group-focus-within/row:visible group-hover/row:visible',
            compact ? 'top-1' : 'top-2',
          )}
        >
          {actions.slice(0, 3).map((action) => {
            const Icon = action.icon
            const name = readLabel(action.label, locale)
            const reason = actionReason(action, item)
            return (
              <ReasonTip key={action.id} title={name} reason={reason}>
                {(describe) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    shape="icon"
                    aria-label={name}
                    {...(reason === undefined
                      ? {
                          disabled: !actionEnabled(action, item),
                          onClick: () => run(action, item),
                        }
                      : REASON_BUTTON)}
                    {...describe}
                  >
                    <Icon aria-hidden="true" className="size-icon" />
                  </Button>
                )}
              </ReasonTip>
            )
          })}
        </span>
      )}
    </div>
  )
  // The dialog sits beside the row, never in it: React events bubble through its portal, and a drag
  // or long press on it would otherwise swipe the row or open its menu.
  if (!swiping)
    return (
      <>
        {row}
        {dialog}
      </>
    )
  const swipeFrame = (
    <div data-slot="mail-swipe" className="relative overflow-clip">
      {pulled !== undefined && (
        <div
          aria-hidden="true"
          data-slot="mail-swipe-underlay"
          data-tone={pulled.tone}
          data-armed={
            Math.abs(drag) >= SWIPE_FIRE * (gesture.current?.width ?? Infinity) ? '' : undefined
          }
          className={cn(
            'absolute inset-0 flex items-center gap-2 px-4 text-sm text-foreground',
            pulledReason !== undefined
              ? 'bg-accent text-muted-foreground'
              : pulled.tone === undefined
                ? 'bg-accent data-armed:bg-brand/15'
                : UNDERLAY_TONE[pulled.tone],
            drag > 0 ? 'justify-start' : 'justify-end',
          )}
        >
          <pulled.action.icon className="size-icon" />
          {pulledReason === undefined ? (
            readLabel(pulled.action.label, locale)
          ) : (
            <span className="flex min-w-0 flex-col">
              {readLabel(pulled.action.label, locale)}
              <span className="text-xs">{pulledReason}</span>
            </span>
          )}
        </div>
      )}
      {row}
    </div>
  )
  return (
    <>
      {swipeFrame}
      {dialog}
    </>
  )
}

function MoreRow({
  compact,
  pageKey,
  onLoad,
}: {
  compact: boolean
  pageKey: string
  onLoad: () => void
}): ReactElement {
  const load = useRef(onLoad)
  useEffect(() => {
    load.current = onLoad
  })
  // One ask per page: the key names the loaded rows, so the next page asks again.
  useEffect(() => load.current(), [pageKey])
  const bar = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
  return (
    <div
      aria-hidden="true"
      data-slot="mail-more"
      className={cn(
        'flex gap-3 border-b border-border px-4',
        compact ? 'h-10 items-center' : 'h-20 py-3',
      )}
    >
      <div className={cn(bar, 'size-7 rounded-full')} />
      <div
        className={cn(
          'flex min-w-0 flex-1',
          compact ? 'items-center gap-3' : 'flex-col gap-2 pt-1',
        )}
      >
        <div className={cn(bar, 'h-3 w-1/3')} />
        {!compact && <div className={cn(bar, 'h-3 w-3/4')} />}
      </div>
    </div>
  )
}

/** What the list passes `VirtualList` beyond the port: several kept rows, the row to reveal, the list's name and keys. */
type ListHost = ComponentType<
  Omit<Parameters<VirtualLike>[0], 'keepIndex'> & {
    keepIndex?: readonly number[]
    revealIndex?: number | undefined
    className?: string
    role?: string
    'aria-labelledby'?: string
    onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void
    onFocus?: (event: FocusEvent<HTMLDivElement>) => void
  }
>

const STEP_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End'])

/** Headers over runs of rows that share a group id; the caller sorts, so a group is one run. */
function groupRuns(
  items: readonly MailItem[],
  groupOf: NonNullable<MailListProps['groupOf']>,
): Entry[] {
  const out: Entry[] = []
  const seen = new Map<string, number>()
  let run: { id: string; section: Extract<Entry, { kind: 'header' }> } | undefined
  for (const item of items) {
    const group = groupOf(item)
    if (run?.id !== group.id) {
      const n = seen.get(group.id) ?? 0
      seen.set(group.id, n + 1)
      const section = {
        kind: 'header' as const,
        id: `${group.id}#${n}`,
        label: group.label,
        count: 0,
      }
      run = { id: group.id, section }
      out.push(section)
    }
    run.section.count += 1
    out.push({ kind: 'row', item })
  }
  return out
}

/** Rows of placeholder lines at the rows' own height, while the mail loads. */
function MailSkeleton(): ReactElement {
  const bar = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
  return (
    <div aria-hidden="true" className="flex h-full flex-col overflow-clip">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="flex h-20 shrink-0 gap-3 border-b border-border px-4 py-3">
          <div className={cn(bar, 'size-7 rounded-full')} />
          <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
            <div className={cn(bar, 'h-3 w-1/3')} />
            <div className={cn(bar, 'h-3 w-3/4')} />
            <div className={cn(bar, 'h-2.5 w-2/3')} />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * A mailbox's list: each row a face (the organisation as a corner badge), the sender, a star, the
 * time, the subject, a snippet and the record it is about; an unread row carries a dot and the
 * heavier weight, and `strong` sets the heavier weight alone. With `onSelectedChange`, the face turns into a checkbox while the row is hovered or holds focus, and on
 * every row while any is selected; the selection is the caller's, and `bulk` floats at the foot
 * inside the list's box. Rows sit under sticky period headers and are windowed, so a mailbox of
 * thousands mounts a screenful. ArrowUp, ArrowDown, Home and End (or j and k) move between rows; `x` selects
 * the focused one, Shift-click or Shift plus an arrow extends the selection from the last toggled row.
 * `groupOf` swaps the period headers for the caller's groups; `hasMore` with `onLoadMore` pages the
 * list; `density="compact"` is one 40 px line; `swipe` runs two of the `actions` on a touch swipe, each side in an optional status `tone`. Without `onSelectedChange` the list has no selection: no checkbox, no `x`, no `bulk`.
 * The list fills its parent's height and scrolls itself: place it in a bounded
 * pane (`SplitPage scroll="panes"`).
 * Context menu: a right click or a long press on a row lists its `actions`, then Open.
 *
 * @useWhen a list of conversations or notifications read newest first, opened into a reader beside it (a mailbox, an inbox, a support queue)
 * @neverWhen the rows are compared by columns (use DataTable), or a feed of events that are not opened (use EventList)
 * @instead RowList, DataTable, EventList
 *
 * @example
 * <MailList
 *   label="Inbox"
 *   items={mail}
 *   now={now}
 *   active={values.mail}
 *   onActiveChange={store.field.mail.set}
 *   selected={ids}
 *   onSelectedChange={setIds}
 *   virtual={VirtualList}
 *   bulk={<BulkBar count={ids.length} onClear={() => setIds([])} actions={bulk} />}
 * />
 */
export function MailList({
  label,
  items,
  now,
  weekStartsOn,
  groupOf,
  hasMore,
  onLoadMore,
  density,
  swipe,
  active,
  onActiveChange,
  selected = [],
  onSelectedChange,
  unreadLabel,
  onStar,
  actions = [],
  virtual,
  bulk,
  phase,
  empty,
}: MailListProps): ReactElement {
  const f = useFormat()
  const t = useMessages(lists, common)
  const standard = useStandardActions()
  const unreadWord = unreadLabel || t('lists.mailUnread')
  const periodLabel = usePeriodLabel()
  const { timeZone } = useIntl()
  const labelId = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const [reveal, setReveal] = useState<number | undefined>(undefined)
  const today = toInstant(now)
  const period = (at: Date) =>
    periodOf(at, today, { timeZone, ...(weekStartsOn !== undefined && { weekStartsOn }) })
  const stamp = (at: Date | number): string => {
    const kind = period(toInstant(at)).kind
    if (kind === 'today' || kind === 'yesterday') return f.time(at)
    if (kind === 'week') return f.date(at, 'weekday')
    if (kind === 'year') return f.date(at, 'short')
    return f.date(at, 'day')
  }
  const heading = (day: Date): string => periodLabel(period(day), day)
  const coarse = useCoarsePointer()
  const compact = density === 'compact' && !coarse
  const rowEntries: Entry[] =
    groupOf === undefined
      ? groupByDay(items, (at) => period(at).key).flatMap((g) => [
          ...(isInstant(g.day)
            ? [{ kind: 'header' as const, id: g.id, label: heading(g.day), count: g.items.length }]
            : []),
          ...g.items.map((item) => ({ kind: 'row' as const, item })),
        ])
      : groupRuns(items, groupOf)
  const entries: Entry[] = hasMore === true ? [...rowEntries, { kind: 'more' }] : rowEntries
  const rowIds = entries.flatMap((e) => (e.kind === 'row' ? [e.item.id] : []))
  const swipeSide = (side: MailSwipeSide | undefined): SwipeSide | undefined => {
    const { action: id, tone } = typeof side === 'string' ? { action: side } : (side ?? {})
    const action = actions.find((a) => a.id === id)
    return action && { action, tone }
  }
  const swipeActions = swipe && { start: swipeSide(swipe.start), end: swipeSide(swipe.end) }
  // One ask per loaded page, even when the sentinel row unmounts and mounts again. The last id tells
  // apart two lists of one length.
  const pageKey = `${items.length}:${items.at(-1)?.id ?? ''}`
  const asked = useRef<string | null>(null)
  const loadMore = (): void => {
    if (asked.current === pageKey) return
    asked.current = pageKey
    onLoadMore?.()
  }
  const headers = entries.flatMap((e, i) => (e.kind === 'header' ? [i] : []))
  const rowAt = (i: number): number | undefined => (entries[i]?.kind === 'row' ? i : undefined)
  const picked = new Set(selected)
  const selecting = onSelectedChange !== undefined && picked.size > 0

  // The last row toggled: a range runs from it.
  const anchor = useRef<string | null>(null)
  const toggle = (id: string): void => {
    anchor.current = id
    onSelectedChange?.(picked.has(id) ? selected.filter((s) => s !== id) : [...selected, id])
  }
  /** Adds the rows between the anchor and the id to the selection; `move` makes the id the new anchor. */
  const selectRange = (id: string, move: boolean): void => {
    if (onSelectedChange === undefined) return
    const from = rowIds.indexOf(anchor.current ?? id)
    const to = rowIds.indexOf(id)
    if (from < 0 || to < 0) return
    const span = rowIds.slice(Math.min(from, to), Math.max(from, to) + 1)
    onSelectedChange([...selected, ...span.filter((s) => !picked.has(s))])
    if (move || anchor.current === null) anchor.current = id
  }

  // Keys move a cursor of entry indexes; the row it lands on takes focus once it is mounted.
  const [pending, setPending] = useState<{ id: string } | null>(null)
  useEffect(() => {
    if (pending === null) return
    const button = scroller.current?.querySelector<HTMLElement>(
      `[data-mail-open="${CSS.escape(pending.id)}"]`,
    )
    if (button === null || button === undefined) return
    button.focus({ preventScroll: true })
  }, [pending])

  // A reveal is applied once: the window scrolls again while one is set and the row count changes, which
  // would pull a reader who has scrolled away back to it. The window's effect runs before this one.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the reveal is consumed by the window's effect in this commit, then cleared
    if (reveal !== undefined) setReveal(undefined)
  }, [reveal])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target as HTMLElement
    const id = target.dataset['mailOpen']
    if (id === undefined) return
    if (
      event.key === 'x' &&
      onSelectedChange !== undefined &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      event.preventDefault()
      toggle(id)
      return
    }
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
    const key =
      plain && event.key === 'j' ? 'ArrowDown' : plain && event.key === 'k' ? 'ArrowUp' : event.key
    if (!STEP_KEYS.has(key)) return
    const at = entries.findIndex((e) => e.kind === 'row' && e.item.id === id)
    const rows = entries.flatMap((e, i) => (e.kind === 'row' ? [i] : []))
    const k = rows.indexOf(at)
    const next =
      key === 'Home'
        ? rows[0]
        : key === 'End'
          ? rows.at(-1)
          : rows[Math.min(rows.length - 1, Math.max(0, k + (key === 'ArrowDown' ? 1 : -1)))]
    if (next === undefined) return
    event.preventDefault()
    const entry = entries[next]
    if (entry?.kind !== 'row') return
    if (event.shiftKey && (key === 'ArrowDown' || key === 'ArrowUp')) {
      anchor.current ??= id
      selectRange(entry.item.id, false)
    }
    setCursor(next)
    setReveal(next)
    setPending({ id: entry.item.id })
  }

  const List = virtual as unknown as ListHost
  const keep = cursor !== null && rowAt(cursor) !== undefined ? [...headers, cursor] : headers
  const resolvedEmpty = itemsEmpty(empty, items.length === 0, t('lists.noMail'))

  return (
    <div
      data-slot="mail-list"
      data-selecting={selecting ? '' : undefined}
      className="group/mail relative flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <HostTitleContext.Provider value={label}>
        <CardPhase
          phase={phase}
          empty={resolvedEmpty}
          skeleton={<MailSkeleton />}
          className="flex min-h-0 flex-1 flex-col"
        >
          {() => (
            <div ref={scroller} className="flex min-h-0 flex-1 flex-col">
              <List
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the window's rows sit beside spacer divs, which a ul cannot hold
                role="list"
                aria-labelledby={labelId}
                className="flex-1"
                count={entries.length}
                estimateSize={(i) => {
                  const e = entries[i]
                  if (e === undefined || e.kind === 'header') return HEADER_H
                  if (compact) return ROW_COMPACT_H
                  return e.kind === 'more' || e.item.entity === undefined ? ROW_H : ROW_CHIP_H
                }}
                getItemKey={(i) => {
                  const e = entries[i]
                  if (e === undefined) return i
                  if (e.kind === 'more') return 'more:'
                  return e.kind === 'header' ? `h:${e.id}` : e.item.id
                }}
                keepIndex={keep}
                revealIndex={reveal}
                onKeyDown={onKeyDown}
                onFocus={(event) => {
                  const id = (event.target as HTMLElement).dataset['mailOpen']
                  if (id === undefined) return
                  const at = entries.findIndex((e) => e.kind === 'row' && e.item.id === id)
                  if (at !== cursor) setCursor(at)
                }}
              >
                {([virtual]) => {
                  const e = virtual === undefined ? undefined : entries[virtual.index]
                  if (e === undefined) return null
                  if (e.kind === 'more') {
                    return <MoreRow compact={compact} pageKey={pageKey} onLoad={loadMore} />
                  }
                  if (e.kind === 'header') {
                    return (
                      <div
                        role="presentation"
                        data-slot="mail-list-header"
                        className="sticky top-0 z-2 flex h-8 items-center gap-1 border-b border-border bg-surface px-4 text-xs font-medium text-muted-foreground"
                      >
                        {e.label}
                        <span className="font-normal tabular-nums">· {f.number(e.count)}</span>
                      </div>
                    )
                  }
                  return (
                    <ObjectMenu
                      enabled
                      groups={({ host }) => [
                        bindActions<MailItem>(actions, e.item),
                        standard(elementTarget(host.querySelector('[data-mail-open]'))),
                      ]}
                    >
                      {(menu) => (
                        <MailRow
                          menu={menu}
                          item={e.item}
                          current={active === e.item.id}
                          checked={onSelectedChange !== undefined && picked.has(e.item.id)}
                          time={stamp(e.item.at)}
                          unreadWord={unreadWord}
                          onOpen={onActiveChange}
                          onToggle={onSelectedChange === undefined ? undefined : toggle}
                          onStar={onStar}
                          actions={actions}
                          compact={compact}
                          onRange={
                            onSelectedChange === undefined
                              ? undefined
                              : (id) => selectRange(id, true)
                          }
                          swipe={swipeActions}
                        />
                      )}
                    </ObjectMenu>
                  )
                }}
              </List>
            </div>
          )}
        </CardPhase>
      </HostTitleContext.Provider>
      <span id={labelId} hidden>
        {label}
      </span>
      {selecting && bulk !== undefined && (
        <div
          data-slot="mail-list-bulk"
          className="pointer-events-none absolute inset-x-3 bottom-3 z-3 flex justify-center *:pointer-events-auto"
        >
          {bulk}
        </div>
      )}
    </div>
  )
}
