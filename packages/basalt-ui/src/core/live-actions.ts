/**
 * The actions a mounted part offers on its current record (a table's row actions on the row the
 * reader is on), for the command palette and its chords. The part registers while it is mounted
 * and the shell reads the live set, so an action declared once on a table is in its "..." menu, its
 * right-click menu, the palette and on its chord. Framework-free, like `record-steps.ts`: the part
 * and the shell meet here without importing each other, and a table with no shell registers into
 * a set nobody reads.
 */
import { actionEnabled, actionReason } from './action'
import type { Action } from './action'
import type { LazyLabel } from './label'
import type { IconComponent, NavTarget } from './ports'

/** One action bound to its part's current record. */
export type LiveAction = {
  /** Unique across parts: the source, then the action's own id. */
  readonly id: string
  /** The action's label; the palette reads it at the provider's locale. */
  readonly label: LazyLabel
  /** The palette section: the part's label. */
  readonly group: string
  readonly icon?: IconComponent | undefined
  readonly chord?: string | undefined
  readonly destructive?: boolean | undefined
  /** True while the part has a record and the action is enabled for it. Read at the key press. */
  readonly live: () => boolean
  /** Why it cannot be done on the record now, where its `enabled` says why. */
  readonly reason: () => string | undefined
  /** The action's second line on the record (`Action.note`). */
  readonly note?: (() => string | undefined) | undefined
  /** `Action.toChat`: the row carries the sign. */
  readonly toChat?: boolean | undefined
  /** Runs the action on the record, or hands back the link it opens. */
  readonly perform: () => { href: string | NavTarget } | undefined
}

/**
 * Menus and listboxes are where an action is chosen, and the palette is where it is run: a press
 * there must not move the record the action applies to.
 */
const TRANSIENT = '[role="menu"], [role="listbox"]'

let last: Element | null = null
let listening = false

function remember(event: Event): void {
  const target = event.target
  if (!(target instanceof Element) || target.closest(TRANSIENT) !== null) return
  if (target.closest('[role="dialog"]')?.querySelector('[data-slot="command-palette"]')) return
  last = target
}

/** Starts remembering the page element the reader last focused or pressed; idempotent. */
export function trackPageTarget(): void {
  listen()
}

function listen(): void {
  if (listening || typeof document === 'undefined') return
  listening = true
  // The element the reader last focused or pressed, which the palette and a chord read after
  // focus has moved into the palette.
  document.addEventListener('focusin', remember, true)
  document.addEventListener('pointerdown', remember, true)
}

/**
 * The element the reader last focused or pressed on the page, outside menus and the palette;
 * `null` before the first press or once it left the document.
 */
export function lastPageTarget(): Element | null {
  return last?.isConnected === true ? last : null
}

type Source = { readonly entries: readonly LiveAction[] }

let sources: readonly Source[] = []
let flat: readonly LiveAction[] = []
const listeners = new Set<() => void>()

function publish(): void {
  flat = sources.flatMap((source) => source.entries)
  for (const listener of listeners) listener()
}

/** Registers a part's bound actions while it is mounted; returns the release. */
export function registerLiveActions(entries: readonly LiveAction[]): () => void {
  listen()
  const source: Source = { entries }
  sources = [...sources, source]
  publish()
  return () => {
    sources = sources.filter((s) => s !== source)
    publish()
  }
}

/** Every registered action, in registration order. The same array until the set changes. */
export function liveActions(): readonly LiveAction[] {
  return flat
}

/** Calls `listener` whenever a part registers or releases; returns the unsubscribe. */
export function subscribeLiveActions(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Binds actions to the record a part reads at the moment they run. `subject` returns `undefined`
 * when the part has no current record; every action is then inert.
 *
 * @example
 * registerLiveActions(bindLiveActions({ source: 'invoices', group: 'Invoices', actions, subject }))
 */
export function bindLiveActions<R>(options: {
  source: string
  group: string
  actions: readonly Action<R>[]
  subject: () => R | undefined
}): LiveAction[] {
  const { source, group, actions, subject } = options
  return actions.map((action) => ({
    id: `${source}:${action.id}`,
    label: action.label,
    group,
    icon: action.icon,
    chord: action.chord,
    destructive: action.destructive,
    toChat: action.toChat,
    note: () => {
      const record = subject()
      return record === undefined ? undefined : action.note?.(record)
    },
    live: () => {
      const record = subject()
      return record !== undefined && actionEnabled(action, record)
    },
    reason: () => {
      const record = subject()
      return record === undefined ? undefined : actionReason(action, record)
    },
    perform: () => {
      const record = subject()
      if (record === undefined || !actionEnabled(action, record)) return undefined
      if (action.href !== undefined) return { href: action.href }
      void action.run(record)
      return undefined
    },
  }))
}
