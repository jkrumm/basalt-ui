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
  /** Inverts the change, which is already applied. Runs at most once, from the toast or `notify.undo`. */
  revert(): void | Promise<void>
  /** How long the Undo action stays offered. Default 8000. */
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
  undo?: { revert: () => void; windowMs: number }
  /** The once-guarded action; absent when the payload had none. */
  action?: { label: string; run: () => void }
}

/** The host's side of the queue. `ToastHost` connects one on mount. */
export type NotifySink = {
  /** Shows the entry; an `id` that is still shown is updated in place. */
  add(entry: NotifyEntry): void
  close(id: string): void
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
/** Per live notification: the payload for `onShow`, and the once-guarded revert. */
const live = new Map<string, { revert?: () => void; done: () => boolean }>()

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

/**
 * Show a toast. Returns its id. Errors stay until dismissed; every other kind closes after 5 s; an
 * explicit `autoClose` under 5000 is raised to 5000. An identical payload within 1,500 ms returns
 * the first toast's id and shows nothing new. A `key` makes a re-emit update the earlier toast of
 * that key in place, under the same id, instead of stacking beside it. `undo` offers Undo, which inverts the change; `action` adds
 * one more button beside it for a follow-up (`run` fires at most once, the toast closes after it).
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
export function notify(kind: NotifyKind, payload: NotificationPayload): string {
  const now = Date.now()
  // An undoable or actionable payload is never a duplicate: each carries its own callback.
  const key = dedupKey(kind, payload)
  const last =
    payload.undo === undefined && payload.action === undefined ? recent.get(key) : undefined
  if (last !== undefined && now - last.at < NOTIFY_DEDUP_MS) return last.id

  const held = payload.key === undefined ? undefined : keyed.get(payload.key)
  if (held !== undefined) forget(held)
  const id = held ?? `basalt-notify-${++sequence}`
  if (payload.key !== undefined) keyed.set(payload.key, id)
  recent.set(key, { id, at: now })
  if (recent.size > NOTIFY_QUEUE_CAP) {
    const oldest = recent.keys().next().value
    if (oldest !== undefined) recent.delete(oldest)
  }

  let reverted = false
  const state: { revert?: () => void; done: () => boolean } = { done: () => reverted }
  const { undo } = payload
  if (undo !== undefined) {
    state.revert = () => {
      if (reverted) return
      reverted = true
      void undo.revert()
    }
  }
  if (undo !== undefined) {
    live.set(id, state)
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
    ...(state.revert === undefined
      ? {}
      : { undo: { revert: state.revert, windowMs: undo?.windowMs ?? UNDO_WINDOW_MS } }),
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
 * Run a notification's `undo.revert` once and close its toast. The app's own Undo path (Cmd+Z, a
 * button) calls this instead of its own function, so the toast action and the app share one revert.
 * Returns false when the notification has no undo or it already ran.
 *
 * @example
 * notify.undo(id)
 */
notify.undo = function undo(id: string): boolean {
  const state = live.get(id)
  if (state?.revert === undefined || state.done()) return false
  // Closed before the revert runs: a `notify` under the same key from inside it must survive.
  if (pending.some((e) => e.id === id)) {
    pending = pending.filter((e) => e.id !== id)
    payloads.delete(id)
  } else sink?.close(id)
  state.revert()
  return true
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
