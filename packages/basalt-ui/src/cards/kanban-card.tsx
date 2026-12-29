import { use, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentType, KeyboardEvent, ReactElement, RefObject } from 'react'
import { flushSync } from 'react-dom'
import { CardEditing } from '../core/card-editing'
import { commitsDraft, confirmsComposition } from '../core/commit-key'
import { cn } from '../core/cn'
import { readLabel } from '../core/label'
import { useLocale } from '../core/use-locale'
import { useContextTrigger } from '../core/context-trigger'
import type { ContextPoint } from '../core/context-trigger'
import { AppLink } from '../core/link'
import { useObjectMenuPopup, usePointAnchor } from '../core/object-menu'
import { cardMenuChunk } from '../core/card-menu-chunk'
import type { CardMenuPopupProps } from '../core/card-menu-popup'
import { useStandardActions } from '../core/use-standard-actions'
import { recordUrl } from '../core/record-address'
import { elementTarget } from '../core/standard-actions'
import { kanban } from '../core/messages/kanban'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { Card } from '../ui/card'
import { RichTooltip } from '../core/rich-tooltip'
import type { CardChip, KanbanCardProps } from './contract'
import { kanbanActions, withoutReplaced } from './kanban-actions'
import { actionEnabled, actionReason, isSubmenu } from '../core/action'
import { ReasonTip } from '../core/reason-tip'
import { ActionRunScope, useActionRun } from '../core/action-run'
import type { Action, MenuEntry } from '../core/action'
import { StatusMark } from './stat-card-parts'

const warned = new Set<string>()

/** Test seam: forget which dev assertions already fired. */
export function resetKanbanWarnings(): void {
  warned.clear()
}

/**
 * The gate is a literal `process.env.NODE_ENV` read, so a bundler folds the body away in
 * production. A `'static'` card inside a draggable wrapper is a card with no keyboard path.
 */
function assertMovable(card: HTMLElement | null, isStatic: boolean): void {
  if (process.env.NODE_ENV === 'production' || !isStatic || warned.has('static-drag')) return
  if ((card?.closest('[draggable="true"]') ?? null) === null) return
  warned.add('static-drag')
  console.warn(
    "KanbanCard: move is 'static' inside a draggable wrapper. A dragged card needs the " +
      'non-drag path (WCAG 2.5.7); pass `move={{ column, index, columns, onMove }}`.',
  )
}

/** `moveInMenu: 'app'` with no `menu` entry leaves the card with no way to move across columns (WCAG 2.5.7). */
function assertAppMenu(empty: boolean): void {
  if (process.env.NODE_ENV === 'production' || !empty || warned.has('app-menu')) return
  warned.add('app-menu')
  console.warn(
    "KanbanCard: moveInMenu is 'app' but the card has no `menu` entry. The app's menu carries " +
      'the non-drag move (WCAG 2.5.7); pass a non-empty `menu`.',
  )
}

const BUTTON =
  'relative inline-flex size-7 shrink-0 items-center justify-center rounded-chip border-0 bg-secondary p-0 text-muted-foreground no-underline shadow-raised hover:text-foreground focus-ring after:absolute after:inset-0 pointer-coarse:size-11 forced-colors:border forced-colors:border-current disabled:opacity-50 aria-disabled:opacity-50'

/** A loading action reads busy to assistive tech, as the card head's buttons do. */
const busy = (action: Action): true | undefined =>
  action.loading?.(undefined) === true ? true : undefined

/**
 * The lazily loaded popup and its open state, shared by the "..." button and a right click. The
 * popup loads on the first hover, focus, touch or context click (`ui/menu` stays out of the card's
 * initial graph, concept E6), and an open that beats the chunk only marks the menu open: the popup
 * opens the moment it arrives. `context` is where a pointer or keyboard context open happened and
 * the standard items it adds, `null` while the button anchors the popup.
 */
function useCardMenu(enabled: boolean): {
  Popup: ComponentType<CardMenuPopupProps> | null
  open: boolean
  context: ContextOpen | null
  warm: () => void
  setOpen: (open: boolean) => void
  toggle: () => void
  openAt: (context: ContextOpen) => void
} {
  const { Popup, load } = useObjectMenuPopup(cardMenuChunk)
  const [open, setOpen] = useState(false)
  const [context, setContext] = useState<ContextOpen | null>(null)
  const warm = (): void => {
    if (enabled) load(() => setOpen(false))
  }
  return {
    Popup,
    open,
    context,
    warm,
    setOpen,
    toggle: () => {
      warm()
      setContext(null)
      setOpen(!open)
    },
    openAt: (next) => {
      warm()
      setContext(next)
      setOpen(true)
    },
  }
}

type ContextOpen = { at: ContextPoint; standard: readonly Action[] }

type CardMenuState = ReturnType<typeof useCardMenu>

/**
 * The card's one menu control. A single action is a plain button or link and never loads the
 * popup; several open the lazily loaded menu (`useCardMenu`), which a right click on the card
 * opens too.
 */
function CardMenu({
  title,
  only,
  button,
  menu,
}: {
  title: string
  only: Action | undefined
  button: RefObject<HTMLButtonElement | null>
  menu: CardMenuState
}): ReactElement {
  const t = useMessages(kanban, common)
  const locale = useLocale()
  const run = useActionRun()
  const { warm, toggle } = menu
  const open = menu.open && menu.context === null

  if (only !== undefined) {
    const name = t('kanban.actionFor', readLabel(only.label, locale), title)
    const live = actionEnabled(only, undefined)
    const reason = actionReason(only, undefined)
    // A link that is not live is the disabled button: an anchor would still follow.
    if ('href' in only && live) {
      return (
        <AppLink
          data-slot="kanban-menu"
          href={only.href}
          aria-label={name}
          className={cn(BUTTON, 'z-1')}
        >
          <Glyph kind="arrow" />
        </AppLink>
      )
    }
    return (
      <ReasonTip title={name} reason={reason}>
        {(describe) => (
          <button
            type="button"
            data-slot="kanban-menu"
            aria-label={name}
            aria-busy={busy(only)}
            {...(reason === undefined ? { disabled: !live } : { 'aria-disabled': true })}
            {...describe}
            onClick={() => {
              if (live) run(only, undefined)
            }}
            className={cn(BUTTON, 'z-1')}
          >
            <Glyph kind="arrow" />
          </button>
        )}
      </ReasonTip>
    )
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        data-slot="kanban-menu"
        aria-label={t('common.actionsFor', title)}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerEnter={warm}
        onFocus={warm}
        onTouchStart={warm}
        onClick={toggle}
        className={cn(BUTTON, 'z-1')}
      >
        <Glyph kind="dots" />
      </button>
    </>
  )
}

/**
 * The card's primary action: one icon button in the card's action cluster, drawn on hover and focus
 * (always under a coarse pointer) with its label as a tooltip, whose popup loads on the first hover
 * or focus. Its cluster shares the age's trailing slot (see `KanbanCard`), so the title never runs under it. `done` fills it with the brand color, eased on the motion scale (no transition under reduced motion).
 */
function PrimaryAction({
  action,
  title,
  done,
}: {
  action: Action
  title: string
  done: boolean
}): ReactElement {
  const t = useMessages(kanban)
  const locale = useLocale()
  const run = useActionRun()
  const label = readLabel(action.label, locale)
  const Icon = action.icon
  const glyph =
    Icon === undefined ? <Glyph kind="check" /> : <Icon className="size-icon" aria-hidden />
  const className = cn(
    BUTTON,
    'z-1 transition-colors duration-fast ease-standard motion-reduce:transition-none',
    done && 'bg-brand-fill text-on-brand hover:text-on-brand',
  )
  const name = t('kanban.actionFor', label, title)
  const live = actionEnabled(action, undefined)
  const reason = actionReason(action, undefined)
  const whyId = useId()
  const control =
    'href' in action && live ? (
      <AppLink
        data-slot="kanban-primary"
        data-done={done ? '' : undefined}
        href={action.href}
        aria-label={name}
        className={className}
      >
        {glyph}
      </AppLink>
    ) : (
      <button
        type="button"
        data-slot="kanban-primary"
        data-done={done ? '' : undefined}
        aria-label={name}
        aria-pressed={done ? true : undefined}
        aria-busy={busy(action)}
        {...(reason === undefined
          ? { disabled: !live }
          : { 'aria-disabled': true, 'aria-describedby': whyId })}
        onClick={() => {
          if (live) run(action, undefined)
        }}
        className={className}
      >
        {glyph}
      </button>
    )
  return (
    <div className="shrink-0">
      <RichTooltip title={label} {...(reason !== undefined && { description: reason })}>
        {control}
      </RichTooltip>
      {reason !== undefined && (
        <span id={whyId} hidden>
          {reason}
        </span>
      )}
    </div>
  )
}

const CHIP_FACE = 'inline-flex h-5 min-w-0 max-w-full items-center gap-1 px-1.5'

function ChipFace({ chip }: { chip: CardChip }): ReactElement {
  return (
    <>
      {chip.icon !== undefined && <chip.icon className="size-3 shrink-0" aria-hidden />}
      <span className="truncate">{chip.label}</span>
    </>
  )
}

/**
 * A chip that changes its value in place: a button that opens a small menu of its choices at the chip on
 * a click, Enter or Space (not on hover, which traps the pointer and has no touch path); hover and focus
 * only light it. It sits over the card's link, and the popup loads on the first hover, focus or touch.
 */
function ChipChoices({
  chip,
  choices,
}: {
  chip: CardChip
  choices: NonNullable<CardChip['choices']>
}): ReactElement {
  const button = useRef<HTMLButtonElement>(null)
  const menu = useCardMenu(true)
  const { Popup, warm } = menu
  return (
    <>
      <button
        ref={button}
        type="button"
        data-slot="kanban-chip"
        aria-haspopup="menu"
        aria-expanded={menu.open}
        onPointerEnter={warm}
        onFocus={warm}
        onTouchStart={warm}
        onClick={menu.toggle}
        // The button is the 24 px target and the face inside it stays 20 px; the negative margin keeps the row's height.
        // A coarse pointer's ::after widens the hit area to 44 px.
        className="group/chip relative z-1 -my-0.5 inline-flex h-6 max-w-full min-w-0 cursor-pointer items-center rounded-chip border-0 bg-transparent p-0 text-inherit focus-ring pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:top-1/2 pointer-coarse:after:h-11 pointer-coarse:after:-translate-y-1/2"
      >
        <span
          className={cn(
            CHIP_FACE,
            'rounded-chip group-hover/chip:bg-selected group-hover/chip:text-foreground group-hover/chip:shadow-raised group-aria-expanded/chip:bg-selected group-aria-expanded/chip:text-foreground group-aria-expanded/chip:shadow-raised',
          )}
        >
          <ChipFace chip={chip} />
        </span>
      </button>
      {Popup !== null && (
        <Popup
          anchor={button}
          pointer={false}
          open={menu.open}
          onOpenChange={menu.setOpen}
          groups={[choices.items]}
          label={choices.label}
        />
      )}
    </>
  )
}

function Glyph({ kind }: { kind: 'dots' | 'arrow' | 'check' }): ReactElement {
  if (kind === 'check')
    return (
      <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
        <path
          d="m3.5 8.5 3 3 6-7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  return kind === 'dots' ? (
    <svg viewBox="0 0 16 16" className="size-icon" fill="currentColor" aria-hidden="true">
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="12.5" cy="8" r="1.25" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
      <path
        d="M3 8h10m-4-4 4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** How long the field waits for what asked for it to leave: its focus return would blur it. */
const MENU_FRAMES = 30
const RETURNS_FOCUS =
  '[role="menu"], [role="dialog"][data-closed], [role="dialog"][data-ending-style]'

/**
 * The title's inline rename: `asked` waits for what asked (a menu, a closing dialog) to leave, `on`
 * draws the field, `closing` has the field save and close. The app's `renaming` opens and closes it
 * by changing, never by holding a value, so a field that ended by a key or a blur stays closed. A
 * board is told while it is open.
 */
function useRename(
  id: string,
  renaming: boolean | undefined,
  changed: ((renaming: boolean) => void) | undefined,
): {
  editing: boolean
  /** The app turned `renaming` off: the field is leaving. */
  closing: boolean
  ask(): void
  start(): void
  stop(): void
} {
  const [state, setState] = useState<'off' | 'asked' | 'on' | 'closing'>('off')
  const board = use(CardEditing)
  const editing = state === 'on' || state === 'closing'
  const was = useRef(false)
  useEffect(() => {
    const now = renaming === true
    if (now === was.current) return
    was.current = now
    setState((held) => {
      const open = held === 'on' || held === 'closing'
      if (now) return open ? 'on' : 'asked'
      return open ? 'closing' : 'off'
    })
  }, [renaming])
  useEffect(() => {
    if (state !== 'asked') return
    let frame = 0
    let frames = 0
    const wait = (): void => {
      const open = document.querySelector(RETURNS_FOCUS) !== null && frames++ < MENU_FRAMES
      // One frame past its removal, so its focus return has run.
      frame = requestAnimationFrame(open ? wait : () => setState('on'))
    }
    wait()
    return () => cancelAnimationFrame(frame)
  }, [state])
  useEffect(() => {
    if (!editing || board === null) return
    board(id)
    return () => board((held) => (held === id ? null : held))
  }, [editing, board, id])
  return {
    editing,
    closing: state === 'closing',
    ask: () => {
      setState('asked')
      changed?.(true)
    },
    start: () => {
      setState('on')
      changed?.(true)
    },
    stop: () => setState('off'),
  }
}

/**
 * The title as a one-line field. Enter, leaving it and its unmount commit, Escape cancels; the Enter
 * that confirms an IME candidate does neither.
 */
function TitleField({
  title,
  label,
  leaving,
  onDone,
}: {
  title: string
  label: string
  /** Save and close, as a blur does, without one. */
  leaving: boolean
  /** `next` is `null` on Escape; `refocus` is set for a key, not for a blur. */
  onDone(next: string | null, refocus: boolean): void
}): ReactElement {
  const [draft, setDraft] = useState(title)
  const input = useRef<HTMLInputElement>(null)
  const ended = useRef(false)
  // Layout phase: the focus lands in the commit that inserts the field, not in a later passive effect.
  useLayoutEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const end = (next: string | null, refocus: boolean): void => {
    if (ended.current) return
    ended.current = true
    onDone(next, refocus)
  }
  const leave = useEffectEvent(() => end(draft, false))
  useEffect(() => {
    if (leaving) leave()
  }, [leaving])
  // An unmount blurs nothing React hears. A microtask later, StrictMode's effect replay has
  // mounted the field again and a real unmount has not.
  const mounted = useRef(false)
  const dropped = useEffectEvent(() => {
    const last = draft
    queueMicrotask(() => {
      if (!mounted.current) end(last, false)
    })
  })
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      dropped()
    }
  }, [])
  return (
    <input
      ref={input}
      data-slot="kanban-title-field"
      aria-label={label}
      autoComplete="off"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => end(draft, false)}
      onKeyDown={(event) => {
        if (confirmsComposition(event)) return
        if (commitsDraft(event)) {
          event.preventDefault()
          end(draft, true)
        } else if (event.key === 'Escape') {
          // Kept from a surrounding sheet or dialog.
          event.preventDefault()
          event.stopPropagation()
          end(null, true)
        }
      }}
      className="relative z-1 -mx-1 h-5 min-w-0 flex-1 rounded-chip border-0 bg-field px-1 text-sm font-medium text-foreground focus-ring"
    />
  )
}

/**
 * A work item on a board: a title that is the card's link (the card's width less the trailing slot, three lines, then clipped; a clipped title
 * reads in full in a tooltip on hover and keyboard focus), a trailing slot that holds the age at rest and the actions on hover and focus
 * (the age gives way to them; the slot is as wide as the age alone and the actions paint over its end, so nothing reflows when they show, and the title's first line keeps room for them; they sit side by side on a coarse pointer), up to two
 * meta lines (each wraps to a second line before it is cut; one line in a `virtual` column), up to four chips (a `CardChip` with `choices` is a button that opens them in place), a reason line and a verdict. Two tab stops, the link and the menu, and a third with `primary`.
 * `quick` draws labelled rows of icon-only buttons first in the menu (a date row, a priority row); an entry of `menu`
 * may be a submenu of choices, the current one ticked. `moveInMenu="app"` (or `Board`'s) leaves the "Move to <column>"
 * and "Move to <row>" rows out, so the app's own `menu` carries the non-drag move (WCAG 2.5.7) and must not be empty.
 * Context menu: a right click, a long press or Shift+F10 lists the moves and the `menu`, then Open,
 * Open in new tab and Copy link of its `href` (a `menu` entry with the `id` `open`, `open-in-new-tab` or
 * `copy-link` replaces that standard item, so each shows once); `contextMenu={false}` leaves the browser menu.
 *
 * `onRename` makes the title editable where it stands: a "Rename" entry in the menu (or F2 with focus
 * on the card) turns it into a one-line field, Enter, leaving the field or unmounting the card calls
 * it with the trimmed title, Escape cancels, and an empty or unchanged one calls nothing. The Enter that confirms an IME
 * candidate is not a commit. The new title shows once the app passes it, so apply it optimistically.
 * The app opens the same field (a native menu command, a double click) with `renaming`: turning it
 * `true` opens, turning it `false` saves and closes as leaving the field does, and `onRenamingChange`
 * reports the menu's and F2's opening and every close the card makes itself.
 *
 * `move` is required, so no card exists without the non-drag path (WCAG 2.5.7): the menu offers
 * Move up and Move down where `index` allows and one move per other column, and calls `onMove`
 * with the `Move` a drop produces. `move.sorted` leaves Move up and Move down out. `'static'` is a read-only board. `Board` draws the columns and
 * owns the drag (through the `DragLike` port); `dragging` dims the source card. The menu loads on
 * first intent. `primary` is one action (Complete, Start) as an icon button beside the menu, at the card's end,
 * drawn in the trailing slot on hover and focus and always under a coarse pointer, named by a tooltip. The first
 * line of the title leaves room for them at rest and on hover alike, so the title never reflows and never runs under them; it runs in one
 * click and is not repeated in the menu. `done` strikes the title and fills the `primary` action. The title clamps at three lines, so a `virtual` board's `cardHeight` counts a three-line title.
 *
 * @useWhen a board column lists work items that move between states
 * @neverWhen the items are rows to compare (use a table) or a headline figure (use a stat card)
 * @instead Card, Board
 *
 * @example
 * <KanbanCard
 *   id={issue.id}
 *   title={issue.title}
 *   href={`/issues/${issue.id}`}
 *   age="2 h"
 *   meta={['EP-412']}
 *   chips={[{ label: 'api' }]}
 *   move={{ column, index, columns, onMove: moveIssue }}
 * />
 */
export function KanbanCard<C extends string>(props: KanbanCardProps<C>): ReactElement {
  return (
    <ActionRunScope>
      <KanbanCardRoot {...props} />
    </ActionRunScope>
  )
}

function KanbanCardRoot<C extends string>(props: KanbanCardProps<C>): ReactElement {
  const { id, title, href, age, meta, chips, reason, status, primary, menu, move, contextMenu } =
    props
  const { onRename, renaming, onRenamingChange } = props
  const rename = useRename(id, renaming, onRenamingChange)
  const done = props.done === true
  const quick = (props.quick ?? []).filter((row) => row.actions.length > 0)
  // The card's own prop wins over what a `Board` gave in `move`.
  const moveInMenu = props.moveInMenu ?? (move === 'static' ? undefined : move.moveInMenu) ?? 'list'
  const t = useMessages(kanban, common)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const isStatic = move === 'static'
  useEffect(() => assertMovable(root.current, isStatic), [isStatic])

  const { moves, extras } = kanbanActions(id, move, menu, t, primary?.id, moveInMenu)
  const appCarriesMove = moveInMenu === 'app' && !isStatic && extras.length === 0
  const own: MenuEntry[] =
    onRename === undefined
      ? extras
      : [{ id: 'rename', label: t('common.rename'), run: rename.ask }, ...extras]
  const entries: readonly MenuEntry[] = [...moves, ...own]
  const hasMenu = entries.length + quick.length > 0
  // One plain action is a button with no menu to open; several entries, a submenu or a quick row are
  // the "..." menu a right click opens too.
  const sole = entries.length === 1 && quick.length === 0 ? entries[0] : undefined
  // Rename stays in the menu: a lone arrow button would not read as it.
  const only = sole !== undefined && !isSubmenu(sole) && sole.id !== 'rename' ? sole : undefined
  const several = hasMenu && only === undefined
  useEffect(() => assertAppMenu(appCarriesMove), [appCarriesMove])
  // A right click lists the card's actions, then the standard items its link gives.
  const contextual = contextMenu !== false && (hasMenu || href !== undefined) && !rename.editing
  const cardMenu = useCardMenu(several || contextual)
  const standard = useStandardActions()
  const trigger = useContextTrigger({
    onOpen: (at, { host }) =>
      cardMenu.openAt({
        at,
        standard: withoutReplaced(
          standard(
            href === undefined
              ? // A table's board card draws no link: its record's address sits beside it.
                { url: recordUrl(host.parentElement) }
              : elementTarget(host.querySelector('[data-slot="kanban-target"]')),
          ),
          menu,
          primary?.id,
        ),
      }),
    disabled: !contextual,
  })
  // F2 on the card renames it, beside the context trigger's own keys.
  const handlers = {
    ...trigger,
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>): void => {
      trigger.onKeyDown(event)
      // Typed in the open field, it bubbles here: nothing to open.
      if (event.key !== 'F2' || onRename === undefined || rename.editing) return
      event.preventDefault()
      rename.start()
    },
  }
  const pointer = usePointAnchor(cardMenu.context?.at ?? null)
  const Popup = cardMenu.Popup
  const shownChips = (chips ?? []).filter((chip) => chip !== undefined)
  const Reason = reason?.icon
  const hasActions = hasMenu || primary !== undefined
  const titleRef = useRef<HTMLParagraphElement>(null)
  // Whether the clamp cuts the title, read when the pointer or focus arrives: only then the tooltip has news.
  const [clipped, setClipped] = useState(false)
  // The action buttons carry their own tooltips; the title's stays out of theirs.
  const [overActions, setOverActions] = useState(false)
  const measure = (): void => {
    const el = titleRef.current
    setClipped(el !== null && el.scrollHeight > el.clientHeight + 1)
  }
  const renamed = (next: string | null, refocus: boolean): void => {
    const value = next?.trim() ?? ''
    if (value !== '' && value !== title) onRename?.(value)
    // Closed by `renaming`: the app knows, and may be naming another card by now.
    if (rename.closing) return rename.stop()
    flushSync(rename.stop)
    onRenamingChange?.(false)
    if (refocus) button.current?.focus()
  }

  return (
    <div
      ref={root}
      {...handlers}
      data-slot="kanban-card"
      data-card-id={id}
      data-done={done ? '' : undefined}
      data-open={cardMenu.open && cardMenu.context !== null ? '' : undefined}
      data-dragging={move !== 'static' && move.dragging === true ? '' : undefined}
      onPointerEnter={measure}
      onFocus={measure}
      className="group/kanban @container h-full min-w-0 data-dragging:opacity-40"
    >
      <RichTooltip title={title} side="bottom" disabled={!clipped || overActions || rename.editing}>
        <Card
          flush
          className="relative h-full group-data-open/kanban:bg-accent in-data-[slot=board-column]:rounded-inset"
        >
          {href !== undefined && (
            <AppLink
              data-slot="kanban-target"
              href={href}
              aria-label={title}
              className="absolute inset-0 z-0 rounded-card focus-ring focus-visible:-outline-offset-2"
            />
          )}
          <div className="flex flex-col gap-1.5 px-3 py-2.5">
            <div className="flex items-start gap-2">
              {rename.editing ? (
                <TitleField
                  title={title}
                  label={t('kanban.actionFor', t('common.rename'), title)}
                  leaving={rename.closing}
                  onDone={renamed}
                />
              ) : (
                <p
                  ref={titleRef}
                  data-slot="kanban-title"
                  className="m-0 min-w-0 flex-1 break-words line-clamp-3 text-sm font-medium text-foreground transition-colors duration-fast ease-standard motion-reduce:transition-none group-data-done/kanban:text-muted-foreground group-data-done/kanban:line-through"
                >
                  {hasActions && (
                    // The room the actions paint in, on the first line only: it is there at rest too, so the title
                    // never reflows when they show, and no title runs under them. A coarse pointer has them in the flow.
                    <span
                      aria-hidden
                      className={cn(
                        'float-end h-5 pointer-coarse:hidden',
                        primary !== undefined && hasMenu ? 'w-15' : 'w-7',
                      )}
                    />
                  )}
                  {title}
                </p>
              )}
              {(age !== undefined || hasActions) && (
                // One trailing slot, in the flow, so the title wraps before it. On a fine pointer the slot is the
                // age alone and the action cluster is positioned over its end, so showing it moves nothing; the
                // title's first line gives it room (the reserve in the title). On a coarse pointer, which has no
                // hover, they sit side by side in the flow. The buttons paint over the card's link (the slot
                // itself does not).
                <div
                  data-slot="kanban-trail"
                  className={cn(
                    'relative grid shrink-0 items-start justify-items-end pointer-coarse:flex pointer-coarse:gap-2',
                    // Kept in the tree: Enter and Escape hand focus back to its menu button.
                    rename.editing && 'invisible',
                    // With no age the slot has no width, so the row gap is taken back.
                    age === undefined && '-ms-2 pointer-coarse:ms-0',
                  )}
                >
                  {age !== undefined && (
                    <span
                      data-slot="kanban-age"
                      className={cn(
                        'col-start-1 row-start-1 text-xs text-muted-foreground tabular-nums',
                        hasActions &&
                          'group-focus-within/kanban:opacity-0 group-hover/kanban:opacity-0 group-has-[[aria-expanded=true]]/kanban:opacity-0 pointer-coarse:opacity-100!',
                      )}
                    >
                      {age}
                    </span>
                  )}
                  {hasActions && (
                    // The buttons are 28 px against a 20 px title line: the negative margin centres them on the
                    // first line without growing the row.
                    <div
                      data-slot="kanban-actions"
                      onPointerEnter={() => setOverActions(true)}
                      onPointerLeave={() => setOverActions(false)}
                      onFocus={() => setOverActions(true)}
                      onBlur={() => setOverActions(false)}
                      className="pointer-events-none absolute end-0 top-0 -mt-1 flex items-center gap-1 opacity-0 group-focus-within/kanban:pointer-events-auto group-focus-within/kanban:opacity-100 group-hover/kanban:pointer-events-auto group-hover/kanban:opacity-100 group-has-[[aria-expanded=true]]/kanban:pointer-events-auto group-has-[[aria-expanded=true]]/kanban:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:static pointer-coarse:mt-0 pointer-coarse:shrink-0 pointer-coarse:opacity-100"
                    >
                      {primary !== undefined && (
                        <PrimaryAction action={primary} title={title} done={done} />
                      )}
                      {hasMenu && (
                        <CardMenu title={title} only={only} button={button} menu={cardMenu} />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            {meta?.map((line) => (
              <p
                key={line}
                data-slot="kanban-meta"
                className="m-0 line-clamp-2 wrap-break-word text-xs text-muted-foreground"
              >
                {line}
              </p>
            ))}
            {shownChips.length > 0 && (
              <ul data-slot="kanban-chips" className="m-0 flex list-none flex-wrap gap-1 p-0">
                {shownChips.map((chip) => (
                  <li
                    key={chip.label}
                    className="inline-flex h-5 max-w-full items-center rounded-chip bg-secondary text-xs text-muted-foreground"
                  >
                    {chip.choices === undefined ? (
                      <span className={CHIP_FACE}>
                        <ChipFace chip={chip} />
                      </span>
                    ) : (
                      <ChipChoices chip={chip} choices={chip.choices} />
                    )}
                  </li>
                ))}
              </ul>
            )}
            {reason !== undefined && (
              <p className="m-0 flex items-start gap-1.5 text-xs text-muted-foreground">
                {Reason !== undefined && <Reason className="mt-0.5 size-3 shrink-0" aria-hidden />}
                <span className="line-clamp-2">{reason.text}</span>
              </p>
            )}
            {status !== undefined && <StatusMark status={status} />}
          </div>
        </Card>
      </RichTooltip>
      {Popup !== null && (several || cardMenu.context !== null) && (
        <Popup
          anchor={pointer ?? button}
          pointer={pointer !== null}
          open={cardMenu.open}
          onOpenChange={cardMenu.setOpen}
          groups={[moves, own, cardMenu.context?.standard ?? []]}
          quick={quick}
        />
      )}
    </div>
  )
}
