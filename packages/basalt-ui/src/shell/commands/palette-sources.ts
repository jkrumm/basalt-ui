/**
 * The palette's record search: the types an app's `PaletteSource` is written in, the debounced and
 * abortable fetch behind them, and the recents each source keeps. The palette draws the rows.
 */
import type { AnyRouter } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { persisted } from '../../core/persisted'
import type { Action } from '../../core/action'
import type { IconComponent, LinkHref, NavTarget } from '../../core/ports'
import { isInAppPath, safeUrl } from '../../core/url'
import { targetHref } from '../../router/nav-target'

/** One record a source found. */
export type PaletteResult = {
  /** Unique within its source. */
  id: string
  title: string
  /** A short noun for the row's last column: 'Supplier', 'Invoice'. */
  kind?: string
  /** A short code in the column before `kind`: '#1204', 'INV-88', '3 open'. */
  reference?: string
  /** One muted line after the title. */
  detail?: string
  icon?: IconComponent
  /** Where choosing the row goes: a `navTarget(...)`, or a URL that leaves the app. */
  to: LinkHref
  /** Secondary actions: a trailing button each, and `Mod+Enter` runs the first. */
  actions?: readonly Action[]
}

/**
 * A row as the palette draws it: a source's result, or a remembered one, whose `to` is the path the
 * router built when it was opened (stored as text, so it comes back as one).
 */
export type ShownResult = Omit<PaletteResult, 'to'> & { to: string | NavTarget }

/** A row of one of the app's own groups: it opens `to` or calls `run`, never both. */
export type PaletteRow = Omit<PaletteResult, 'to'> &
  ({ to: LinkHref; run?: never } | { run: () => void | Promise<void>; to?: never })

/** A group the app names and fills itself: 'Recent', 'This page'. */
export type PaletteGroup = {
  /** The group heading, unique within the list. */
  label: string
  /** Drawn in this order; each `id` is unique within its group. */
  rows: readonly PaletteRow[]
}

/** A place the palette searches records in. */
export type PaletteSource = {
  /** Stable: keys the recents in storage. */
  id: string
  /** The group heading. */
  label: string
  /** Called with the trimmed query, debounced (150 ms); a newer query aborts the older call through signal. */
  search(query: string, signal: AbortSignal): Promise<readonly PaletteResult[]>
  /** Rows shown at most. Default 8. */
  limit?: number
  /** Opened results remembered and shown while the query is empty. Default 5; 0 turns it off. */
  recents?: number
}

const DEBOUNCE_MS = 150
const DEFAULT_LIMIT = 8
const DEFAULT_RECENTS = 5

/** What a recent keeps: no function, no icon, and a `to` that is text. */
type Recent = {
  id: string
  title: string
  kind?: string
  reference?: string
  detail?: string
  to: string
}

const NONE: readonly unknown[] = []

function recentsStore(source: PaletteSource) {
  return persisted<readonly unknown[]>(`palette-recents:${source.id}`, {
    version: 1,
    initial: NONE,
  })
}

/** Whether a result may be opened: an in-app path, or a URL the untrusted policy admits; never empty. */
const opensSafely = (href: string): boolean =>
  href !== '' && (isInAppPath(href) || safeUrl(href, 'untrusted') !== null)

function isRecent(value: unknown): value is Recent {
  if (typeof value !== 'object' || value === null) return false
  const { id, title, kind, reference, detail, to } = value as Record<string, unknown>
  return (
    typeof id === 'string' &&
    typeof title === 'string' &&
    typeof to === 'string' &&
    opensSafely(to) &&
    (kind === undefined || typeof kind === 'string') &&
    (reference === undefined || typeof reference === 'string') &&
    (detail === undefined || typeof detail === 'string')
  )
}

/** The opened results a source remembers, most recent first. */
export function readRecents(source: PaletteSource): readonly ShownResult[] {
  const limit = source.recents ?? DEFAULT_RECENTS
  if (limit <= 0) return []
  return recentsStore(source).get().filter(isRecent).slice(0, limit)
}

/** Moves a result to the front of its source's recents. A target the router cannot build is not kept. */
export function rememberRecent(
  router: AnyRouter,
  source: PaletteSource,
  result: ShownResult,
): void {
  const limit = source.recents ?? DEFAULT_RECENTS
  if (limit <= 0) return
  const to = typeof result.to === 'string' ? result.to : targetHref(router, result.to)
  if (to === undefined) return
  const entry: Recent = {
    id: result.id,
    title: result.title,
    ...(result.kind !== undefined && { kind: result.kind }),
    ...(result.reference !== undefined && { reference: result.reference }),
    ...(result.detail !== undefined && { detail: result.detail }),
    to,
  }
  const store = recentsStore(source)
  store.set(
    [
      entry,
      ...store
        .get()
        .filter(isRecent)
        .filter((recent) => recent.id !== result.id),
    ].slice(0, limit),
  )
}

/**
 * Navigates to a result's `to`: an in-app path or target through the router; any other string only
 * when the untrusted URL policy admits it (https, mailto, tel, same-origin), by the browser. An empty
 * or refused one does nothing.
 */
export function openResult(router: AnyRouter, to: string | NavTarget): void {
  const href = typeof to === 'string' ? to : targetHref(router, to)
  if (href === undefined || !opensSafely(href)) return
  if (isInAppPath(href)) {
    void router.navigate({ href } as never)
    return
  }
  window.location.assign(href)
}

export type SourceRows = { source: PaletteSource; results: readonly ShownResult[] }

const NO_ANSWERS: Readonly<Record<string, readonly ShownResult[]>> = {}

/**
 * The rows of every source for a query: its recents while the query is empty, else what `search`
 * last answered, capped at `limit`. A query is sent once it has rested for 150 ms and a newer one
 * aborts the older through its signal, as does closing. A failed search yields no rows for its
 * source; the previous rows stay until the new ones arrive. `version` re-reads the recents.
 */
export function useSourceRows(
  sources: readonly PaletteSource[],
  query: string,
  open: boolean,
  version: number,
): readonly SourceRows[] {
  const [answers, setAnswers] = useState(NO_ANSWERS)
  // Closing drops what was found, so the next opening starts without the last session's rows.
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (!open) setAnswers(NO_ANSWERS)
  }
  const latest = useRef(sources)
  useEffect(() => {
    latest.current = sources
  })
  const ids = sources.map((source) => source.id).join('\n')
  const text = query.trim()

  useEffect(() => {
    if (!open || text === '') return
    const controller = new AbortController()
    const answer = (id: string, results: readonly ShownResult[]): void => {
      if (controller.signal.aborted) return
      setAnswers((before) => ({ ...before, [id]: results }))
    }
    const ask = async (source: PaletteSource): Promise<void> => {
      try {
        answer(source.id, await source.search(text, controller.signal))
      } catch (error: unknown) {
        if (controller.signal.aborted) return
        if (process.env.NODE_ENV !== 'production')
          // oxlint-disable-next-line no-console -- a development warning for a source whose search rejected
          console.warn(`[basalt] palette source "${source.id}" failed to search`, error)
        answer(source.id, [])
      }
    }
    const timer = setTimeout(() => {
      for (const source of latest.current) void ask(source)
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // `ids` restarts the search when the set of sources changes; the sources themselves are read from the ref.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- see above
  }, [open, text, ids])

  if (!open) return []
  // `version` has no use here but to make a caller's recents change re-run this read.
  void version
  return sources.map((source) => ({
    source,
    results:
      text === ''
        ? readRecents(source)
        : (answers[source.id] ?? []).slice(0, source.limit ?? DEFAULT_LIMIT),
  }))
}
