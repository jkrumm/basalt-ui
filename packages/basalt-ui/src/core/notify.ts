/**
 * `notify` — the intent-to-priority queue behind every toast (docs/v3/concepts/state-persistence-forms.md
 * section 5). It lives in core and imports no Base UI: a call made before the `ToastHost` chunk has
 * loaded waits in the queue (cap 50) and is delivered when the host mounts, so no early call is lost.
 *
 * Runtime imports: none. The register seam is a type import only.
 */
import type { Slot } from '../register'

/** The four kinds basalt ships. An app adds more by augmenting `BasaltRegister['notifications']`. */
export type DefaultNotifyKind = 'error' | 'success' | 'info' | 'warning'

type Registered = Slot<'notifications', Record<string, unknown>>

/** A shipped kind, or a key the app registered under `BasaltRegister['notifications']`. */
export type NotifyKind = DefaultNotifyKind | Extract<keyof Registered, string>

export type NotifyUndo = {
  /**
   * Inverts the change, which is already applied. Runs once per step, from the toast, `notify.undo`
   * or `notify.undoLast`; again only after a `redo`. Must not call `notify` with `undo`: one called
   * synchronously inside shows without Undo and enters no history.
   */
  revert(): void | Promise<void>
  /**
   * Applies the change again after `revert`; without it an undone change is dropped from the history.
   * The same rule as `revert`: no `notify` with `undo` from inside.
   */
  redo?(): void | Promise<void>
  /** How long the toast's Undo action stays offered; the history keeps the change past it. Default 8000. */
  windowMs?: number
}

export type NotifyAction = {
  /** The button's text, in the app's own words: the toast has no catalogue key for it. */
  label: string
  /** Runs at most once, from the toast button; the toast closes after it. Never inverts the change: that is `undo`. */
  run(): void | Promise<void>
}

export type NotificationPayload = {
  message: string
  title?: string
  /** Milliseconds, clamped to at least 5000; `false` keeps the toast until dismissed. */
  autoClose?: number | false
  undo?: NotifyUndo
  /** A second action beside Undo (never instead of it), e.g. "Always for this merchant". */
  action?: NotifyAction
  /**
   * Short lines behind a "Details" disclosure in the toast (a failed command's step list). The toast
   * stays as short as without it: the lines show only when the reader opens it. Blank lines are
   * dropped; none left means no disclosure.
   */
  details?: readonly string[]
  /**
   * Names the event this notification reports (`'sync-failed'`). A later `notify` with the same key
   * updates the earlier one: the id stays, and an open toast changes in place (no close and reopen)
   * to exactly the new payload, is announced again and restarts its timer and Undo window.
   * `onShow` sees the key so an inbox keeps one entry per key. `notify.dismiss(key)` retracts it
   * when a later event makes it moot.
   */
  key?: string
}

/** Called as a notification of the kind is delivered; see `notify.onShow`. */
export type NotifyShowHook = (payload: NotificationPayload, id: string) => void

/** What the host renders: the payload with its intent resolved to a priority and a timeout. */
export type NotifyEntry = {
  id: string
  kind: string
  message: string
  title?: string
  /** The lines behind the Details disclosure; absent when the payload had none. */
  details?: readonly string[]
  /** `error` is announced urgently; everything else politely. */
  priority: 'high' | 'low'
  /** Milliseconds; 0 keeps the toast until dismissed. */
  timeout: number
  undo?: {
    revert: () => void
    windowMs: number
    /** `busy`: another step's promise is pending; `off`: this change can no longer be undone. */
    state: () => 'ready' | 'busy' | 'off'
  }
  /** The once-guarded action; absent when the payload had none. */
  action?: { label: string; run: () => void }
}

/** The host's side of the queue. `ToastHost` connects one on mount. */
export type NotifySink = {
  /** Shows the entry; an `id` that is still shown is updated in place. */
  add(entry: NotifyEntry): void
  close(id: string): void
  /** Draws the open toasts again: the history was cleared, so their Undo reads as disabled. */
  refresh?(): void
}

/** The floor of every auto-close: Base UI's own default, and the length a toast needs to be read. */
export const NOTIFY_FLOOR_MS = 5000
/** The same payload within this window shows one toast. */
export const NOTIFY_DEDUP_MS = 1500
/** The queue holds this many until a host mounts; the oldest is dropped past it. */
export const NOTIFY_QUEUE_CAP = 50
/** A dev warning fires when a notification waits this long with no host. */
export const NOTIFY_NO_HOST_MS = 3000
const UNDO_WINDOW_MS = 8000
/** The undo history keeps this many changes; the oldest leaves past it. */
const HISTORY_CAP = 100

function timeoutOf(kind: string, autoClose: NotificationPayload['autoClose']): number {
  if (autoClose === false) return 0
  if (autoClose !== undefined) return Math.max(NOTIFY_FLOOR_MS, autoClose)
  return kind === 'error' ? 0 : NOTIFY_FLOOR_MS
}

let sink: NotifySink | undefined
let pending: NotifyEntry[] = []
let sequence = 0
let warnTimer: ReturnType<typeof setTimeout> | undefined
const recent = new Map<string, { id: string; at: number }>()

/** One undoable change. It outlives its toast, and a key may hold several: two changes, two steps. */
type Change = {
  id: string
  key: string | undefined
  undo: NotifyUndo
  /** `done`: applied and revertible; `undone`: waiting for redo; `off`: neither, ever again. */
  at: 'done' | 'undone' | 'off'
  /** A newer change arrived while its step was pending: it is dropped when the step settles. */
  superseded: boolean
}
/** Per live notification: the change its toast and `notify.undo` revert. */
const live = new Map<string, Change>()
/** Applied changes, oldest first. */
let done: Change[] = []
/** Undone changes that have a redo, the next to redo last. */
let undone: Change[] = []
/** The change whose revert or redo has not settled; every other step waits. */
let running: Change | undefined
/** True while a revert or redo is on the call stack: what it notifies is a report, not a change. */
let stepping = false
let holds = 0

function drop(change: Change): void {
  change.at = 'off'
  done = done.filter((c) => c !== change)
  undone = undone.filter((c) => c !== change)
}

/** File a change whose step succeeded on the other side. */
function moved(change: Change, redone: boolean): void {
  if (change.at === 'off') return
  if (change.superseded) return drop(change)
  const from = redone ? undone : done
  // One the cap pushed out is still revertible from its toast, but returns to neither list.
  if (!from.includes(change) || (!redone && change.undo.redo === undefined)) return drop(change)
  drop(change)
  change.at = redone ? 'done' : 'undone'
  ;(redone ? done : undone).push(change)
}

/** Run one revert or redo. A throw or a rejection leaves the change where it was. */
function step(change: Change, redone: boolean): void {
  running = change
  stepping = true
  let result: void | Promise<void>
  try {
    result = redone ? change.undo.redo?.() : change.undo.revert()
  } catch (error) {
    running = undefined
    throw error
  } finally {
    stepping = false
  }
  if (result === undefined || typeof result.then !== 'function') {
    running = undefined
    moved(change, redone)
    return
  }
  const settled = (): void => {
    if (running === change) running = undefined
  }
  // Not caught: a rejection is rethrown as an unhandled one.
  void result.then(
    () => {
      settled()
      moved(change, redone)
    },
    (error: unknown) => {
      settled()
      if (change.superseded) drop(change)
      throw error
    },
  )
}

/** Close or unqueue one notification's toast. */
function closeToast(id: string): void {
  if (pending.some((e) => e.id === id)) {
    pending = pending.filter((e) => e.id !== id)
    payloads.delete(id)
  } else sink?.close(id)
}

/** A change under `key` became final (sent, or dismissed): it leaves the history. */
function settleKey(key: string): void {
  for (const change of [...done, ...undone, ...live.values()]) {
    if (change.key === key) drop(change)
  }
}

/** Enter a new change: the newest step, and the end of what could be redone. */
function record(change: Change): void {
  if (running !== undefined) running.superseded = true
  for (const stale of undone) stale.at = 'off'
  undone = []
  done.push(change)
  if (done.length > HISTORY_CAP) done.shift()
}

function dedupKey(kind: string, p: NotificationPayload): string {
  return JSON.stringify([
    kind,
    p.title ?? null,
    p.message,
    p.undo === undefined,
    p.action === undefined,
    p.key ?? null,
    p.details ?? null,
  ])
}

/** Per key: the id of the notification that currently owns it. */
const keyed = new Map<string, string>()
const hooks = new Map<string, NotifyShowHook>()
const payloads = new Map<string, NotificationPayload>()

function deliver(entry: NotifyEntry, payload: NotificationPayload): void {
  payloads.delete(entry.id)
  sink?.add(entry)
  try {
    hooks.get(entry.kind)?.(payload, entry.id)
  } catch (error) {
    // thrown after this turn: the rest of the queue is still delivered
    queueMicrotask(() => {
      throw error
    })
  }
}

/** Drop what is remembered about a notification: its dedup entries, revert and payload. */
function forget(id: string): void {
  for (const [dedup, entry] of recent) if (entry.id === id) recent.delete(dedup)
  live.delete(id)
  payloads.delete(id)
}

/** Close or unqueue the notification that owns `key`; true when there was one. */
function retire(key: string): boolean {
  const id = keyed.get(key)
  if (id === undefined) return false
  keyed.delete(key)
  forget(id)
  if (pending.some((e) => e.id === id)) pending = pending.filter((e) => e.id !== id)
  else sink?.close(id)
  return true
}

function armNoHostWarning(): void {
  if (process.env.NODE_ENV === 'production' || warnTimer !== undefined) return
  warnTimer = setTimeout(() => {
    warnTimer = undefined
    if (sink !== undefined || pending.length === 0) return
    console.warn(
      `basalt-ui notify: ${pending.length} notification(s) are waiting and no <ToastHost /> is mounted. ` +
        'Render <ToastHost /> from "basalt-ui/page" once, inside the app.',
    )
  }, NOTIFY_NO_HOST_MS)
}

/** The toast button's side of a change. */
function toastUndo(change: Change, windowMs: number): NonNullable<NotifyEntry['undo']> {
  const state = (): 'ready' | 'busy' | 'off' =>
    change.at !== 'done' ? 'off' : running === undefined ? 'ready' : 'busy'
  return {
    windowMs,
    state,
    revert: () => {
      if (state() === 'ready') step(change, false)
    },
  }
}

/**
 * Show a toast. Returns its id. Errors stay until dismissed; every other kind closes after 5 s; an
 * explicit `autoClose` under 5000 is raised to 5000. An identical payload within 1,500 ms returns
 * the first toast's id and shows nothing new. A `key` makes a re-emit update the earlier toast of
 * that key in place, under the same id, instead of stacking beside it. `undo` offers Undo, which inverts the change; `action` adds
 * one more button beside it for a follow-up (`run` fires at most once, the toast closes after it).
 * Every call with `undo` also enters the undo history (`notify.undoLast`, `notify.redo`). A later
 * call with the same `key` and no `undo` removes that key's changes from it.
 *
 * @useWhen a result needs a short, passing note the user can ignore
 * @neverWhen the message must be read to continue, or belongs next to a field
 * @instead Alert, Dialog
 *
 * @example
 * notify('success', { message: 'Saved' })
 * notify('error', { message: 'Upload failed', title: 'photo.jpg' })
 * notify('error', { message: 'Sync failed', key: 'sync' })
 * notify('info', { message: 'Sending…', key: 'send', autoClose: false, undo: { revert: cancel } })
 * notify('success', { message: 'Sent', key: 'send' })
 * notify('info', { message: 'Category set', action: { label: 'Always for Rewe', run: () => saveRule() } })
 * notify('error', { title: 'TV off failed', message: 'soundbar.off: no IR answer', details: ['tv.off: ok', 'soundbar.off: no IR answer'] })
 */
export function notify(kind: NotifyKind, input: NotificationPayload): string {
  let payload = input
  if (stepping && input.undo !== undefined) {
    const { undo: _, ...rest } = input
    payload = rest
  }
  const now = Date.now()
  // An undoable or actionable payload is never a duplicate: each carries its own callback.
  const key = dedupKey(kind, payload)
  const last =
    payload.undo === undefined && payload.action === undefined ? recent.get(key) : undefined
  if (last !== undefined && now - last.at < NOTIFY_DEDUP_MS) return last.id

  const held = payload.key === undefined ? undefined : keyed.get(payload.key)
  if (payload.undo === undefined && !stepping && payload.key !== undefined) settleKey(payload.key)
  if (held !== undefined) forget(held)
  const id = held ?? `basalt-notify-${++sequence}`
  if (payload.key !== undefined) keyed.set(payload.key, id)
  recent.set(key, { id, at: now })
  if (recent.size > NOTIFY_QUEUE_CAP) {
    const oldest = recent.keys().next().value
    if (oldest !== undefined) recent.delete(oldest)
  }

  const { undo } = payload
  let change: Change | undefined
  if (undo !== undefined) {
    change = { id, key: payload.key, undo, at: 'done', superseded: false }
    record(change)
    live.set(id, change)
    if (live.size > NOTIFY_QUEUE_CAP) {
      const oldest = live.keys().next().value
      if (oldest !== undefined) live.delete(oldest)
    }
  }
  let acted = false
  const { action } = payload
  const runAction =
    action === undefined
      ? undefined
      : () => {
          if (acted) return
          acted = true
          void action.run()
        }
  payloads.set(id, payload)
  const details = payload.details?.filter((line) => line.trim() !== '') ?? []

  const entry: NotifyEntry = {
    id,
    kind,
    message: payload.message,
    priority: kind === 'error' ? 'high' : 'low',
    timeout: timeoutOf(kind, payload.autoClose),
    ...(payload.title === undefined ? {} : { title: payload.title }),
    ...(details.length === 0 ? {} : { details }),
    ...(change === undefined ? {} : { undo: toastUndo(change, undo?.windowMs ?? UNDO_WINDOW_MS) }),
    ...(action === undefined || runAction === undefined
      ? {}
      : { action: { label: action.label, run: runAction } }),
  }

  const queuedAt = pending.findIndex((e) => e.id === id)
  if (queuedAt !== -1) pending[queuedAt] = entry
  else if (sink === undefined) {
    pending.push(entry)
    if (pending.length > NOTIFY_QUEUE_CAP) {
      const dropped = pending.shift()
      if (dropped !== undefined) {
        live.delete(dropped.id)
        payloads.delete(dropped.id)
        const droppedKey = [...keyed].find(([, owner]) => owner === dropped.id)?.[0]
        if (droppedKey !== undefined) keyed.delete(droppedKey)
      }
    }
    armNoHostWarning()
  } else {
    deliver(entry, payload)
  }
  return id
}

/**
 * Run a notification's `undo.revert` once and close its toast. The app's own Undo path (a button)
 * calls this instead of its own function, so the toast action, the history and the app share one
 * revert. Returns false when there is nothing to revert: no undo, already undone, or a step pending.
 *
 * @example
 * notify.undo(id)
 */
notify.undo = function undo(id: string): boolean {
  const change = live.get(id)
  if (change === undefined || change.at !== 'done' || running !== undefined) return false
  // Closed before the revert runs: a `notify` under the same key from inside it must survive.
  closeToast(id)
  step(change, false)
  return true
}

/**
 * Whether `undoLast` would revert something now: a change is in the history, no step is pending and
 * nothing holds the history.
 *
 * @example
 * notify.canUndo()
 */
notify.canUndo = function canUndo(): boolean {
  return holds === 0 && running === undefined && done.length > 0
}

/**
 * Whether `redo` would apply something now.
 *
 * @example
 * notify.canRedo()
 */
notify.canRedo = function canRedo(): boolean {
  return holds === 0 && running === undefined && undone.length > 0
}

/**
 * Revert the newest change of the history and close its toast. Returns false when it did nothing
 * (`canUndo`). The `windowMs` of a toast does not bound it.
 *
 * @example
 * notify.undoLast()
 */
notify.undoLast = function undoLast(): boolean {
  const change = done.at(-1)
  if (change === undefined || !notify.canUndo()) return false
  // Under one key the toast may belong to a newer change by now: that one stays.
  if (live.get(change.id) === change) closeToast(change.id)
  step(change, false)
  return true
}

/**
 * Apply the last undone change again; it is undoable once more. Returns false when it did nothing.
 *
 * @example
 * notify.redo()
 */
notify.redo = function redo(): boolean {
  const change = undone.at(-1)
  if (change === undefined || !notify.canRedo()) return false
  step(change, true)
  return true
}

/**
 * Keep `undoLast` and `redo` off while a screen has undo steps of its own (an editor). Returns the
 * release.
 *
 * @example
 * useEffect(() => notify.holdHistory(), [])
 */
notify.holdHistory = function holdHistory(): () => void {
  holds += 1
  let released = false
  return () => {
    if (released) return
    released = true
    holds = Math.max(0, holds - 1)
  }
}

/**
 * Forget every change and disable the Undo of open toasts. Call it when the data behind the entries
 * is replaced (another account or database): their reverts would write into the new one.
 *
 * @example
 * notify.clearHistory()
 */
notify.clearHistory = function clearHistory(): void {
  for (const change of [...done, ...undone, ...live.values()]) change.at = 'off'
  if (running !== undefined) running.at = 'off'
  done = []
  undone = []
  sink?.refresh?.()
}

/**
 * Retract the notification that owns `key`: its toast closes, or it leaves the queue unshown.
 * Call it when a later event makes it moot (the sync that failed has since succeeded). Returns
 * true when a notification was registered under the key (it may already have closed on its own),
 * false when none was.
 *
 * @example
 * notify.dismiss('sync')
 */
notify.dismiss = function dismiss(key: string): boolean {
  settleKey(key)
  return retire(key)
}

/**
 * Register a kind's `onShow` hook, called once as each of its notifications is delivered to the
 * host (after a queued one drains, too). This is where an inbox recipe hangs. Returns the
 * unregister function.
 *
 * @example
 * const off = notify.onShow('error', (payload, id) => inbox.push(id, payload.message))
 */
notify.onShow = function onShow(kind: NotifyKind, hook: NotifyShowHook): () => void {
  hooks.set(kind, hook)
  return () => {
    if (hooks.get(kind) === hook) hooks.delete(kind)
  }
}

/**
 * Connect the host: queued notifications are delivered in order, later ones directly. Returns the
 * disconnect function; a second host replaces the first.
 *
 * @internal
 */
export function connectNotifyHost(next: NotifySink): () => void {
  sink = next
  if (warnTimer !== undefined) {
    clearTimeout(warnTimer)
    warnTimer = undefined
  }
  const queued = pending
  pending = []
  for (const entry of queued) {
    const payload = payloads.get(entry.id)
    if (payload !== undefined) deliver(entry, payload)
  }
  return () => {
    if (sink === next) sink = undefined
  }
}

/** @internal Test seam: forget every queued, live and recent notification. */
export function resetNotify(): void {
  notify.clearHistory()
  running = undefined
  holds = 0
  sink = undefined
  pending = []
  sequence = 0
  if (warnTimer !== undefined) clearTimeout(warnTimer)
  warnTimer = undefined
  recent.clear()
  keyed.clear()
  live.clear()
  payloads.clear()
  hooks.clear()
}
