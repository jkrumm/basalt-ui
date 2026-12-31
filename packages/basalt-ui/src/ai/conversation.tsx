/**
 * `Conversation`: the scroller around the messages of a chat. Plain DOM and no virtual list: every
 * message is in the document, so find in page and text marking work. A row is laid out once; once
 * out of view it costs no layout (`content-visibility: auto`) and counts with the height it had.
 *
 * It stands one of four ways. At the end it follows what arrives. After the person's own send his
 * message goes near the top and the answer grows below it. A new `answer` that does not fit stands
 * with its first line near the top. Scrolled anywhere else it stays still, and a button counts what
 * arrived and leads down. Older messages put in on top, a picture that
 * loads and a card that opens above the view move nothing he reads (`conversation-scroll.ts`).
 *
 * With `ruler` a wide conversation gets a gutter of ticks beside its messages, one per marked
 * item (`conversation-ruler.tsx`).
 *
 * A long conversation mounts its end first and the older messages in small steps right after, so it
 * opens at once; the steps move nothing, like any other older message.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'
import { cn } from '../core/cn'
import { ai } from '../core/messages/ai'
import { useMessages } from '../core/messages/use-messages'
import { forwardWheel } from '../core/wheel-forward'
import { Button } from '../ui/button'
import {
  ROW_ID,
  anchorOf,
  appendedTo,
  drawLine,
  drift,
  edgeOf,
  gapOf,
  firstRow,
  holdAt,
  newLine,
  sizeLater,
  skipWhenOut,
  rowId,
  rowOf,
} from './conversation-scroll'
import type { ConversationPlace, Held } from './conversation-scroll'
import { ConversationRuler } from './conversation-ruler'
import type { ConversationTick } from './conversation-ruler'
import { DownGlyph } from './glyphs'

export type { ConversationPlace } from './conversation-scroll'
export type { ConversationTick } from './conversation-ruler'

/** What a `Conversation` needs of a message: its id and who wrote it (`from`, or the AI SDK's `role`). */
export type ConversationItem = { id: string; from?: string; role?: string }

export type ConversationProps<T extends ConversationItem> = {
  /** Names the scroller for a screen reader: "Conversation". */
  'aria-label': string
  /** The messages, oldest first. Older ones may be put in on top at any time. */
  items: readonly T[]
  /**
   * Draws one message, usually a `Message`. `streaming` is true for the last one while the
   * conversation streams. A function that keeps its identity redraws only the messages that changed.
   */
  children: (item: T, state: { streaming: boolean }) => ReactNode
  /** True while the last message is still being written; it is read out once it is done. */
  streaming?: boolean | undefined
  /**
   * Whether an appended message was sent from this page, so the view goes to it. Left out, every
   * appended message of the `user` was.
   */
  isSend?: ((item: T) => boolean) | undefined
  /**
   * The scroller's `data-scroll-restoration-id`. Left out, a new one at each mount.
   * `routerDefaults` resets no conversation's scroller, however it is named.
   */
  scrollRestorationId?: string | undefined
  /** Where it opens: a kept place. Without one (and no `linkedId`) it opens at the end. */
  defaultPlace?: ConversationPlace | null | undefined
  /** A link to one message: it opens there, and goes there again whenever the id changes. */
  linkedId?: string | undefined
  /**
   * The first thing that is new: the `data-anchor` of an element inside a row. A line stands before
   * it. Without a kept place or a link the conversation opens there, also when the id arrives after
   * the messages and he has not moved; while the line is below the view the button counts the
   * messages from there and leads to it.
   */
  newFrom?: string | undefined
  /** What the line before `newFrom` says: "New since 09:05". Default "New". */
  newLabel?: string | undefined
  /**
   * The newest answer: the `data-anchor` of an element inside a row. When it changes while he
   * follows, the answer's first line comes to stand 16 px below the top; one that fits ends at the
   * bottom as before.
   */
  answer?: string | undefined
  /**
   * A tick beside the conversation for each message this returns one for; a press goes to the
   * message and the tick of the one being read is dark. Shown only where the conversation is at
   * least 800 px wide.
   */
  ruler?: ((item: T) => ConversationTick | null) | undefined
  /** Where the reader stands, as he scrolls; `null` is at the end. Keep it per conversation. */
  onPlaceChange?: ((place: ConversationPlace | null) => void) | undefined
  /** Layout only (`flex-1`, `max-h-96`): it needs a bounded height to scroll in. */
  className?: string | undefined
}

/** The messages a conversation mounts at once, and in each later step. */
const FIRST_ROWS = 30
const STEP_ROWS = 25

/** Where a sent or linked message, a new answer or the line before the new stands below the top of the view, in px. */
const TOP_INSET = 16

/** How the scroller's own restoration name starts. */
const SCROLL_ID = 'ai-conversation-'

/** Closer to the end than this is at the end. */
const END_SLACK = 2

/** How far below the top a sent message stands; a very tall one shows its end. */
const inset = (view: HTMLElement, row: Element): number =>
  Math.min(TOP_INSET, view.clientHeight / 3 - row.getBoundingClientRect().height)

/**
 * Where it stands: following the end, holding a sent message or a new answer, or what is read.
 * `below` is where a sent message was first put: its row may grow and shrink with an answer inside.
 */
type Stand =
  | { at: 'end' }
  | { at: 'sent'; id: string; below?: number }
  | { at: 'answer'; id: string }
  | { at: 'read' }

const own = (item: ConversationItem): boolean => (item.from ?? item.role) === 'user'

type RowProps<T> = {
  item: T
  streaming: boolean
  /** Mounted far below the opened place; read at the mount only. */
  later: boolean
  render: ConversationProps<ConversationItem & T>['children']
}

function Row<T extends ConversationItem>({
  item,
  streaming,
  later,
  render,
}: RowProps<T>): ReactElement {
  const row = useRef<HTMLLIElement>(null)
  const deferred = useRef(later)
  // Before the parent's effect reads any layout, or the deferred rows are laid out after all.
  useLayoutEffect(() => (deferred.current ? sizeLater : skipWhenOut)(row.current!), [])
  return (
    <li
      ref={row}
      {...{ [ROW_ID]: item.id }}
      className="flex min-w-0 flex-col px-3 py-3 [contain-intrinsic-size:auto_var(--basalt-message-size,6rem)] data-sized:[content-visibility:auto]"
    >
      {render(item as T & ConversationItem, { streaming })}
    </li>
  )
}

const MemoRow = memo(Row) as typeof Row

/** The index the first mounted rows start at: the end, or the place to open. */
function firstMounted(ids: readonly string[], place: string | undefined): number {
  const last = Math.max(0, ids.length - FIRST_ROWS)
  const at = place === undefined ? -1 : ids.indexOf(place)
  return at < 0 ? last : Math.max(0, Math.min(last, at - FIRST_ROWS / 2))
}

/** Hands a wheel over an element laid on the thread to it. Native: React's wheel listener is passive. */
function useForwardedWheel(
  scroller: RefObject<HTMLElement | null>,
  present: boolean,
): RefObject<HTMLDivElement | null> {
  const over = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = over.current
    if (node === null) return
    const forward = (e: WheelEvent): void => forwardWheel(e, node, scroller.current ?? undefined)
    node.addEventListener('wheel', forward, { passive: false })
    return () => node.removeEventListener('wheel', forward)
  }, [scroller, present])
  return over
}

/**
 * The messages of one conversation in a scroller that keeps the reader where he is: at the end it
 * follows, after his own send his message stands near the top, scrolled up nothing moves and a
 * button counts what is new. Key it by conversation.
 * Pass `isSend` to say which appended messages this page sent, if `user` messages also arrive from
 * elsewhere, such as another device or a refetched cached list. The view then goes only to messages it
 * returns true for, and the others count as new. By default, every appended `user` message counts as a
 * send and the view goes to it.
 * The scroller has its own `data-scroll-restoration-id`, new at each mount, so a router never carries
 * one chat's scroll position into another. `scrollRestorationId` sets that name instead. With a name
 * that stays across mounts, the router's saved scroll position overrides `defaultPlace`.
 *
 * @useWhen the thread of a chat: messages that arrive, stream and grow while someone reads them
 * @neverWhen the rows are records of one height (VirtualList) or a finished document (Prose)
 * @instead VirtualList
 *
 * @example
 * <Conversation aria-label="Conversation" items={messages} streaming={busy} className="flex-1">
 *   {(m, { streaming }) => <Message from={m.role} streaming={streaming}>{partView(m.parts)}</Message>}
 * </Conversation>
 */
export function Conversation<T extends ConversationItem>({
  'aria-label': label,
  items,
  children,
  streaming = false,
  isSend = own,
  scrollRestorationId,
  defaultPlace,
  linkedId,
  newFrom,
  newLabel,
  answer,
  onPlaceChange,
  ruler,
  className,
}: ConversationProps<T>): ReactElement {
  const t = useMessages(ai)
  const scroller = useRef<HTMLElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const room = useRef<HTMLDivElement>(null)

  // A router's scroll restoration keys an unnamed scroller by its place in the document, so two
  // chats shared one place. A name per mount matches no other's; set after it, so SSR agrees.
  useLayoutEffect(() => {
    scroller.current!.setAttribute(
      'data-scroll-restoration-id',
      scrollRestorationId ?? `${SCROLL_ID}${Math.random().toString(36).slice(2)}`,
    )
  }, [scrollRestorationId])

  const ids = items.map((item) => item.id)
  const last = ids.at(-1)
  const ticks = ruler
    ? items.flatMap((item) => {
        const tick = ruler(item)
        return tick === null ? [] : [{ ...tick, id: item.id }]
      })
    : []

  // The id of the oldest mounted message, `null` once all are: an id stays right when older
  // messages are put in on top, an index would not.
  const [mounted, setMounted] = useState(() => ({
    seeded: ids.length > 0,
    from: ids[firstMounted(ids, linkedId ?? defaultPlace?.id)] ?? null,
  }))
  // The rows far below a place opened at, which the first mount lays out later.
  const later = useRef<ReadonlySet<string> | null>(null)
  if (later.current === null && ids.length > 0) {
    const start = firstMounted(ids, linkedId ?? defaultPlace?.id)
    later.current = new Set(ids.slice(start + FIRST_ROWS))
  }
  // A history that arrives after the first render opens like one that was there.
  if (!mounted.seeded && ids.length > 0) {
    setMounted({ seeded: true, from: ids[firstMounted(ids, linkedId ?? defaultPlace?.id)] ?? null })
  }
  const from = mounted.from === null ? 0 : Math.max(0, ids.indexOf(mounted.from))

  const [below, setBelow] = useState(false)
  const [count, setCount] = useState(0)
  // The messages from the line on, while the line is still below the view; 0 otherwise.
  const [ahead, setAhead] = useState(0)
  const [current, setCurrent] = useState<string>()
  const [said, setSaid] = useState<readonly { id: string; text: string }[]>([])

  const stand = useRef<Stand>({ at: 'end' })
  const held = useRef<Held>([])
  const written = useRef(0)
  const tall = useRef(0)
  // `null` before the first look: what is there at the mount is history, what follows an empty one is not.
  const known = useRef<readonly string[] | null>(null)
  const opened = useRef(false)
  const linked = useRef<string | undefined>(undefined)
  const frame = useRef(0)
  const told = useRef('')
  const unread = useRef<string[]>([])
  // The message a tick asked for: `pinned` until the reader scrolls, `wanted` while it is not mounted.
  const pinned = useRef<string | undefined>(undefined)
  const wanted = useRef<string | undefined>(undefined)
  const line = useRef<HTMLElement | null>(null)
  // The line that has been in view, and whether the conversation has opened at one.
  const seen = useRef<string | undefined>(undefined)
  const lined = useRef(false)
  // True once he has moved the thread himself or sent: a line that arrives late does not take him.
  const touched = useRef(false)
  // The answer last given, and the one that still fits below where he follows.
  const answered = useRef(answer)
  const coming = useRef<string | undefined>(undefined)
  const report = useRef(onPlaceChange)
  report.current = onPlaceChange

  /** The sent message or the new answer it holds near the top, and how far below the top. */
  const topped = (view: HTMLElement, rows: HTMLElement): [Element, number] | null => {
    const state = stand.current
    if (state.at === 'sent') {
      const row = rowOf(rows, state.id)
      return row === null ? null : [row, (state.below ??= inset(view, row))]
    }
    const node = state.at === 'answer' ? anchorOf(rows, state.id) : null
    return node === null ? null : [node, TOP_INSET]
  }

  /** The reader takes over: nothing that was about to happen takes him anywhere. */
  const taken = (): void => {
    touched.current = true
    coming.current = undefined
  }

  /** An answer that no longer fits below him takes the top. */
  const meet = (view: HTMLElement, rows: HTMLElement): void => {
    const id = coming.current
    if (id === undefined || stand.current.at === 'read') return
    const node = anchorOf(rows, id)
    if (node === null) return
    // Under a sent message it has the room that message leaves; following the end, the whole view.
    const sent = stand.current.at === 'sent' ? topped(view, rows) : null
    const [first, below] = sent ?? [node, TOP_INSET]
    const bottom = rows.getBoundingClientRect().bottom
    if (below + bottom - first.getBoundingClientRect().top <= view.clientHeight) return
    stand.current = { at: 'answer', id }
    coming.current = undefined
  }

  /** Room below the last message, so a sent one can stand at the top before its answer fills it. */
  const makeRoom = (view: HTMLElement, rows: HTMLElement): void => {
    const top = topped(view, rows)
    const spacer = room.current!
    if (top === null) {
      // Only ever give room back: taking it from under a reader would move him.
      const spare = gapOf(view)
      const height = spacer.offsetHeight
      if (height > 0 && spare > 0) spacer.style.height = `${Math.max(0, height - spare)}px`
      return
    }
    const [node, below] = top
    const used = rows.getBoundingClientRect().bottom - node.getBoundingClientRect().top
    spacer.style.height = `${Math.max(0, view.clientHeight - below - used)}px`
  }

  const show = (): void => {
    const view = scroller.current!
    const rows = list.current!
    const hidden = rows.getBoundingClientRect().bottom - view.getBoundingClientRect().bottom > 8
    let to = 0
    const mark = line.current
    if (mark?.isConnected && seen.current !== newFrom) {
      if (mark.getBoundingClientRect().top < view.getBoundingClientRect().bottom - 8) {
        seen.current = newFrom
      } else {
        const row = mark.closest(`[${ROW_ID}]`)
        const at = row === null ? -1 : ids.indexOf(rowId(row))
        // Rows that hold a question and its answer are his own: the row with the line still counts.
        if (at >= 0) to = Math.max(1, items.slice(at).filter((item) => !isSend(item)).length)
      }
    }
    setAhead(to)
    setBelow((stand.current.at !== 'end' && hidden) || to > 0)
    if (stand.current.at === 'end') setCount(0)
    read(view, rows)
  }

  /** The tick of what is read: the last marked message that starts above the reading line. */
  const read = (view: HTMLElement, rows: HTMLElement): void => {
    if (ticks.length === 0) return
    if (gapOf(view) < END_SLACK) return setCurrent(pinned.current ?? ticks.at(-1)!.id)
    const row = firstRow(rows, edgeOf(view) + TOP_INSET + 1)
    const at = row === null ? -1 : ids.indexOf(rowId(row))
    setCurrent((ticks.findLast((tick) => ids.indexOf(tick.id) <= at) ?? ticks[0]!).id)
  }

  /**
   * A view that grew (a keyboard that closed) lowers `scrollTop` by itself to stay inside the
   * content, and more can arrive before anyone looks: that move is the browser's, not the reader's.
   */
  const clamped = (view: HTMLElement): boolean => {
    const by = written.current - view.scrollTop
    return stand.current.at !== 'read' && by > 0 && by <= view.clientHeight - tall.current + 1
  }

  /**
   * The reader may have scrolled with its event still to come, while the content changed under him:
   * hear him first, so what moves the view next does not undo it.
   */
  const heard = (view: HTMLElement, rows: HTMLElement): void => {
    const by = view.scrollTop - written.current
    if (Math.abs(by) < 1 || gapOf(view) < END_SLACK || clamped(view)) return
    held.current =
      stand.current.at === 'read'
        ? held.current.map(({ node, top }) => ({ node, top: top - by }))
        : holdAt(rows, edgeOf(view), view.clientHeight)
    stand.current = { at: 'read' }
    written.current = view.scrollTop
    taken()
  }

  /** Puts the view where it stands, after anything that may have moved the content. */
  const keep = (): void => {
    const view = scroller.current
    const rows = list.current
    if (view === null || rows === null) return
    if (stand.current.at === 'read') deepen()
    line.current ??= newLine()
    drawLine(line.current, rows, newFrom, newLabel ?? t('ai.conversationNewLine'))
    heard(view, rows)
    meet(view, rows)
    makeRoom(view, rows)
    const state = stand.current
    if (state.at === 'end') view.scrollTop = view.scrollHeight
    else if (state.at === 'read') view.scrollTop += drift(held.current, edgeOf(view))
    else {
      const top = topped(view, rows)
      if (top !== null) {
        view.scrollTop += top[0].getBoundingClientRect().top - edgeOf(view) - top[1]
      }
    }
    written.current = view.scrollTop
    tall.current = view.clientHeight
    show()
    tell()
  }

  /** Gives the place out when it is another one than last told. */
  const tell = (): void => {
    let place: ConversationPlace | null = null
    if (stand.current.at !== 'end') {
      const edge = edgeOf(scroller.current!)
      const row = firstRow(list.current!, edge)
      if (row !== null) place = { id: rowId(row), offset: edge - row.getBoundingClientRect().top }
    }
    const key = place === null ? '' : `${place.id} ${Math.round(place.offset)}`
    if (key === told.current) return
    told.current = key
    report.current?.(place)
  }

  const moved = (): void => {
    const view = scroller.current!
    const rows = list.current!
    // Its own writes come back as scroll events too; only the reader's are read.
    if (Math.abs(view.scrollTop - written.current) < 1) return
    if (clamped(view)) return keep()
    pinned.current = undefined
    taken()
    written.current = view.scrollTop
    tall.current = view.clientHeight
    const atEnd = gapOf(view) < END_SLACK
    stand.current = atEnd ? { at: 'end' } : { at: 'read' }
    const edge = edgeOf(view)
    held.current = atEnd ? [] : holdAt(rows, edge, view.clientHeight)
    makeRoom(view, rows)
    show()
    deepen()
    tell()
  }

  /**
   * A row that just came into view may not be laid out while its scroll event runs (WebKit), so
   * nothing inside it can be held yet: look again once it is.
   */
  const deepen = (): void => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => {
        const view = scroller.current
        if (view === null || stand.current.at !== 'read') return
        if (Math.abs(view.scrollTop - written.current) >= 1) return
        // A row may have been laid out since: put back what is held before looking again.
        view.scrollTop += drift(held.current, edgeOf(view))
        written.current = view.scrollTop
        // The browser rounds a scroll position. What is left over is not a new place: taken as one,
        // it adds up with every look while older messages mount.
        const over = drift(held.current, edgeOf(view))
        const rounded = Math.abs(over) < 1 ? over : 0
        held.current = holdAt(list.current!, edgeOf(view), view.clientHeight).map(
          ({ node, top }) => ({ node, top: top - rounded }),
        )
      })
    })
  }

  /**
   * Something he opens or closes himself stays under his finger, also at the end: the content moves
   * below it, not the thing he pressed.
   */
  const pressed = ({ target }: { target: EventTarget }): void => {
    const view = scroller.current!
    const toggle = target instanceof Element ? target.closest('[aria-expanded]') : null
    if (toggle === null) return
    stand.current = { at: 'read' }
    taken()
    written.current = view.scrollTop
    held.current = [{ node: toggle, top: toggle.getBoundingClientRect().top - edgeOf(view) }]
    // Closing something may leave him at the end: once it has moved, follow again.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (stand.current.at !== 'read' || scroller.current === null) return
        if (gapOf(view) < END_SLACK) stand.current = { at: 'end' }
      }),
    )
  }

  /** Goes to one message, or to the line before the new, and stands there. */
  const open = (node: Element | null, offset: number): boolean => {
    const view = scroller.current!
    if (node === null || !node.isConnected) return false
    // Its real height, not the remembered guess: an offset may reach far into it.
    ;(node.closest(`[${ROW_ID}]`) as HTMLElement).style.contentVisibility = 'visible'
    stand.current = { at: 'read' }
    coming.current = undefined
    held.current = [{ node, top: -offset }]
    written.current = view.scrollTop
    keep()
    // The row stays held until the reader moves: the rows below it still get their real size.
    if (gapOf(view) < END_SLACK) stand.current = { at: 'end' }
    return true
  }

  const openRow = (id: string, offset: number): boolean => open(rowOf(list.current!, id), offset)

  /** The line before the new, drawn now if it was not yet. */
  const drawn = (): HTMLElement | null => {
    line.current ??= newLine()
    drawLine(line.current, list.current!, newFrom, newLabel ?? t('ai.conversationNewLine'))
    return line.current
  }

  useLayoutEffect(() => {
    if (items.length === 0) {
      known.current = []
      return
    }
    // Into an empty chat one message, or a send and its reply, arrives as new; more than that is a
    // history. A history of one or two looks the same and is taken for new.
    const first = known.current?.length === 0 && ids.length <= 2
    const added = first ? ids : appendedTo(known.current ?? [], ids)
    known.current = ids
    const sent = added.findLast((id) => isSend(items[ids.indexOf(id)]!))
    const others = added.filter((id) => !isSend(items[ids.indexOf(id)]!))
    unread.current.push(...others)
    if (added.length > 0) pinned.current = undefined
    if (sent !== undefined) {
      stand.current = { at: 'sent', id: sent }
      taken()
      setCount(0)
    } else if (stand.current.at === 'read' || stand.current.at === 'answer') {
      setCount((n) => n + others.length)
    }
    // What was there at the mount is history; an answer that changes later is new to him.
    if (answer !== answered.current || first) {
      if ((opened.current || first) && stand.current.at !== 'read') coming.current = answer
      // An older answer lets go of the top: he follows again until the new one takes it.
      if (stand.current.at === 'answer') {
        stand.current = { at: 'end' }
        room.current!.style.height = '0px'
      }
      answered.current = answer
    }

    if (linkedId !== undefined && linked.current !== linkedId) {
      if (openRow(linkedId, -TOP_INSET)) linked.current = linkedId
      else if (from > 0) setMounted({ seeded: true, from: null })
    } else if (!opened.current && defaultPlace !== undefined && defaultPlace !== null) {
      openRow(defaultPlace.id, defaultPlace.offset)
    } else if (
      newFrom !== undefined &&
      !lined.current &&
      !touched.current &&
      linkedId === undefined &&
      (defaultPlace ?? null) === null
    ) {
      if (open(drawn(), -TOP_INSET)) lined.current = true
      else if (from > 0) setMounted({ seeded: true, from: null })
    }
    if (wanted.current !== undefined && openRow(wanted.current, -TOP_INSET)) {
      wanted.current = undefined
    }
    opened.current = true
    keep()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs when the messages, the link or a mark change; the rest is read as of then, and a resize is the observer's
  }, [items, linkedId, from, newFrom, newLabel, answer])

  // Older messages of a long history, a step at a time, after what is shown has painted. A stream
  // must not restart the step's timer, so the ids are read when it fires.
  const latestIds = useRef(ids)
  latestIds.current = ids
  useEffect(() => {
    if (from === 0) return
    const step = setTimeout(() => {
      const next = Math.max(0, from - STEP_ROWS)
      setMounted({ seeded: true, from: next === 0 ? null : latestIds.current[next]! })
    }, 16)
    return () => clearTimeout(step)
  }, [from])

  // A picture that loads, a card that opens, a row that gets its real size, a keyboard that opens.
  const keeping = useRef(keep)
  keeping.current = keep
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => keeping.current())
    observer.observe(scroller.current!)
    observer.observe(list.current!)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame.current)
    }
  }, [])

  // Each new message is read out once, when it is whole.
  useEffect(() => {
    const ready = unread.current.filter((id) => !(streaming && id === last))
    if (ready.length === 0) return
    unread.current = unread.current.filter((id) => !ready.includes(id))
    const texts = ready.flatMap((id) => {
      const row = rowOf(list.current!, id)
      const body = row?.querySelector('[data-slot="ai-message-body"]') ?? row
      const text = body?.textContent?.trim()
      return text ? [{ id, text }] : []
    })
    // The last few stay in the region: a removed node is not read again, an added one once.
    setSaid((before) => [...before, ...texts].slice(-4))
  }, [items, streaming, last])

  // The button and the ruler sit over the scroller, not in it: a wheel on them goes to the thread, as
  // one over the thread would, and the page around it stays still.
  const latestButton = useForwardedWheel(scroller, below)
  const rulerBox = useForwardedWheel(scroller, ticks.length > 0)

  /** Goes to a tick's message; one of the older ones still to be mounted is mounted first. */
  const jump = (id: string): void => {
    pinned.current = id
    taken()
    if (openRow(id, -TOP_INSET)) return
    wanted.current = id
    setMounted({ seeded: true, from: null })
  }

  const latest = (): void => {
    taken()
    // First to the line before the new, where there is one below; from there to the end.
    if (ahead === 0 || !open(drawn(), -TOP_INSET)) {
      stand.current = { at: 'end' }
      written.current = scroller.current!.scrollTop
      keep()
    }
    scroller.current!.focus({ preventScroll: true })
  }

  return (
    <div
      data-slot="ai-conversation"
      className={cn('relative flex min-h-0 min-w-0 flex-col', ruler && '@container', className)}
    >
      <section
        ref={scroller}
        // `routerDefaults` leaves this scroller out of its reset, whatever its restoration name.
        data-conversation-scroller=""
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scroll box must be reachable by keyboard
        tabIndex={0}
        onScroll={moved}
        onClickCapture={pressed}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain focus-ring [overflow-anchor:none] [scrollbar-color:var(--basalt-line)_transparent] [scrollbar-gutter:stable_both-edges] [scrollbar-width:thin]',
          ticks.length > 0 && '@wide:ps-8',
        )}
      >
        <ol ref={list} className="flex min-w-0 flex-col">
          {items.slice(from).map((item) => (
            <MemoRow
              key={item.id}
              item={item}
              streaming={streaming && item.id === last}
              later={later.current?.has(item.id) === true}
              render={children}
            />
          ))}
        </ol>
        <div ref={room} aria-hidden="true" />
      </section>
      {ticks.length > 0 && (
        <ConversationRuler ref={rulerBox} ticks={ticks} current={current} onPress={jump} />
      )}
      {below && (
        <div
          ref={latestButton}
          data-slot="ai-conversation-latest"
          className="absolute bottom-2 left-1/2 -translate-x-1/2"
        >
          {(ahead || count) > 0 ? (
            <Button className="shadow-raised" onClick={latest}>
              {t('ai.conversationNew', ahead || count)}
              <DownGlyph />
            </Button>
          ) : (
            <Button
              shape="icon"
              aria-label={t('ai.conversationLatest')}
              className="shadow-raised"
              onClick={latest}
            >
              <DownGlyph />
            </Button>
          )}
        </div>
      )}
      <div aria-live="polite" className="sr-only">
        {said.map(({ id, text }) => (
          <p key={id}>{text}</p>
        ))}
      </div>
    </div>
  )
}
