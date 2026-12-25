/**
 * `usePeek`: the address, the click handler, the history and the Escape rule behind `Peek`
 * (`basalt-ui/page`). The panel draws; this owns what it shows and how the address changes. No JSX
 * in this folder, and nothing from `ui/*`: the app composes the two.
 */
import { useRouter, useRouterState } from '@tanstack/react-router'
import type { AnyRouter, LocationRewrite } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { isDiscarding, requestLeave } from '../core/leave-guard'
import type { ControlHandle, NavTarget } from '../core/ports'
import { navTarget } from './nav-target'

/**
 * The router's own pathname for a URL the page links to: the input half of its `rewrite` (which
 * TanStack Router composes with `basepath`) applied, as the router does when it reads the address.
 * A link under a locale prefix (`/de/issues/12`) is then matched as the route it names (`/issues/12`).
 */
function routerPath(router: { readonly rewrite?: LocationRewrite | undefined }, url: URL): string {
  const read = router.rewrite?.input?.({ url: new URL(url.href) })
  if (read instanceof URL) return read.pathname
  if (typeof read === 'string') return new URL(read, url.origin).pathname
  return url.pathname
}

/** A record kind's page, with one `$id` segment: `/issues/$id`. */
export type PeekPattern = `/${string}$id${string}`

/** The record kinds a peek can show, by the name written in the address. */
export type PeekKinds = Readonly<Record<string, PeekPattern>>

/** The record the peek shows. */
export type PeekTarget<K extends string = string> = { kind: K; id: string }

/**
 * The URL field that holds the address: `field.string()` in a global store. `link(value)` is what
 * a click on a typed `Link` writes; `usePeek` navigates with it so the write keeps the field's own
 * encoding.
 */
export type PeekField = Pick<ControlHandle<string>, 'useValue' | 'clear'> & {
  link(value: string): { search: object }
}

export type PeekOptions<K extends PeekKinds> = {
  field: PeekField
  kinds: K
  /**
   * A second URL field (`?dock=kind/id`) for the shell's `Dock`: the record kept open beside the
   * screen. Without it there is no dock, `pin` does nothing and `dock.open` stays `null`.
   */
  dockField?: PeekField
}

/** The docked record: the same three members as a peek, minus history (the dock is layout, not a place). */
export type DockedState<K extends string = string> = {
  /** The record to show, or `null` while no dock is open or it names an unknown kind. It stays through route changes. */
  open: PeekTarget<K> | null
  /** Clears the dock field in place. */
  close: () => void
  /** The open record's own page as a route target, to pass to `Dock fullPage`. */
  fullPage: NavTarget | null
  /** The same page as the address the router publishes (`/issues/12`, `/demo/issues/12` under a basepath), for text that copies it: a link prop takes `fullPage`. */
  fullPageHref: string | null
}

export type PeekState<K extends string = string> = {
  /** The record to show, or `null` while the peek is closed, names an unknown kind or the page it opened on is gone. */
  open: PeekTarget<K> | null
  /** Closes it: one step back while on the entry this hook pushed, else the field cleared in place. */
  close: () => void
  /** The open record's own page as a route target, to pass to `Peek fullPage`. */
  fullPage: NavTarget | null
  /** The same page as the address the router publishes (`/issues/12`, `/demo/issues/12` under a basepath), for text that copies it: a link prop takes `fullPage`. */
  fullPageHref: string | null
  /** Moves the open peek's record into the dock and closes the peek, in one replace. Nothing while no peek is open or there is no `dockField`. */
  pin: () => void
  /**
   * Swaps the open peek to another record of its kind, in place: one replace, so Back still closes
   * the peek. `Peek records`' `onStep`. Nothing while no peek is open.
   */
  go: (id: string) => void
  /** The docked record, when `dockField` is given. */
  dock: DockedState<K>
}

/** Another popup (a popover, the palette, a menu) is open: Escape is its, not the panel's. */
const OTHER_POPUP = '[role="dialog"][data-open], [role="menu"], [role="listbox"]'

type Matcher = { kind: string; pattern: RegExp }

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** `/issues/$id` as an anchored pattern with the id in group 1. */
function matcherOf(kind: string, path: PeekPattern): Matcher {
  const [before = '', after = ''] = path.split('$id')
  return { kind, pattern: new RegExp(`^${escaped(before)}([^/]+)${escaped(after)}/?$`) }
}

function matchPath(matchers: readonly Matcher[], pathname: string): PeekTarget | null {
  for (const { kind, pattern } of matchers) {
    const id = pattern.exec(pathname)?.[1]
    if (id === undefined) continue
    try {
      return { kind, id: decodeURIComponent(id) }
    } catch {
      return null // a malformed percent escape is no record's address
    }
  }
  return null
}

/** No `dockField`: a field that is always empty and never written. */
const NO_DOCK: PeekField = {
  useValue: () => ['', () => {}],
  clear: () => {},
  link: () => ({ search: {} }),
}

/** `kind/id` as written in the address; `null` for an empty value or a kind the app did not declare. */
function parse(value: string, kinds: PeekKinds): PeekTarget | null {
  const cut = value.indexOf('/')
  if (cut <= 0 || cut === value.length - 1) return null
  const kind = value.slice(0, cut)
  return Object.hasOwn(kinds, kind) ? { kind, id: value.slice(cut + 1) } : null
}

/**
 * The record a link points at, by the same `kinds` a `usePeek` is given: `null` for an address
 * that is another origin, not a kind's page or unparseable. It reads the path only, so a query or
 * a hash does not matter. The path is matched as written, so a router that rewrites its URLs (a
 * locale prefix) takes the path it routes: `/issues/12`, not the browser's `/de/issues/12`. Use it to
 * show a summary of what a link opens, from the one declaration
 * the peek already uses.
 *
 * @useWhen a link to a record should show that record's summary on hover, focus or tap, and the app already declares its record kinds for `usePeek`
 * @neverWhen the address is not a record page, or the app has no `kinds` (a card on any link takes its content directly)
 * @instead usePeek, Peek
 *
 * @example
 * recordAt({ issue: '/issues/$id' }, '/issues/12?tab=notes') // { kind: 'issue', id: '12' }
 * recordAt({ issue: '/issues/$id' }, '/pulls/12') // null
 */
export function recordAt<const K extends PeekKinds>(
  kinds: K,
  href: string,
): PeekTarget<keyof K & string> | null {
  const base = typeof window === 'undefined' ? 'http://localhost' : window.location.origin
  let url: URL
  try {
    url = new URL(href, base)
  } catch {
    return null
  }
  if (url.origin !== base) return null
  const matchers = Object.entries(kinds).map(([kind, path]) => matcherOf(kind, path))
  return matchPath(matchers, url.pathname) as PeekTarget<keyof K & string> | null
}

const format = (target: PeekTarget): string => `${target.kind}/${target.id}`

/** The click the browser would follow itself in this tab: not another button, a modifier or a new-tab link. */
function isPlainClick(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  )
}

const isField = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/**
 * The peek's address and behaviour. `field` holds `kind/id` (`?peek=issue/12`) on any page, so a
 * reload or a shared link restores it; `kinds` names each record kind's page (`/issues/$id`).
 *
 * One click handler serves every link: a plain click on a same-origin link to a kind's page opens
 * the peek instead, so no screen wires it. Not intercepted: a modifier or middle click, a link with
 * a `target` or `download`, a link inside `data-peek="off"` (the panel's own full-page link),
 * another origin, and, while the peek is closed, any link on a page that is itself a kind's (the
 * record's own page is the full view). Opening from closed pushes one history entry, swapping
 * replaces it, so Escape, the close button and Back all leave the page exactly as it was. After a
 * later push on the same page (a tab), Escape and the close button replace, and keep that entry.
 * Escape belongs to an open popover, menu or listbox first; inside a field it only leaves the field.
 * Escape and a swap by link ask `Discard unsaved changes?` first while a form in the open `Peek` (or,
 * for a link while docked, the `Dock`) has unsaved edits. `close`, `go`, `pin` and `dock.close` never
 * ask: a save calls `close` while its form still reads dirty.
 * The peek belongs to the page it was opened on: on another pathname it is closed with a replace.
 *
 * With `dockField` the same hook serves the shell's `Dock`: `pin()` moves an open peek's record into
 * the dock (one replace, so the entry the peek pushed now holds the dock), and while a dock is open
 * a plain click on a record link swaps the dock's record instead of opening a peek, on any page,
 * a record's own page included. The dock, unlike the peek, survives a pathname change; opening,
 * swapping and closing it replace the entry, so it adds no history.
 *
 * Mount it once, inside the router and (for `Peek` and `Dock`) inside `AppShell`.
 *
 * @useWhen records are listed on many pages and a plain click on any link to one should open it in a side panel beside the list
 * @neverWhen one page owns the record and its panel (use `PageAside` with a string field), or the click must always navigate
 * @instead PageAside, Peek
 *
 * @example
 * const peek = usePeek({ field: globals.field.peek, kinds: { issue: '/issues/$id' } })
 * // peek.open is { kind: 'issue', id: '12' } for ?peek=issue/12, else null
 */
export function usePeek<const K extends PeekKinds>({
  field,
  kinds,
  dockField = NO_DOCK,
}: PeekOptions<K>): PeekState<keyof K & string> {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [value] = field.useValue()
  const target = parse(value, kinds)
  const [dockValue] = dockField.useValue()
  const dockTarget = parse(dockValue, kinds)

  // The page the panel was opened on: a reload into an open peek adopts the page it lands on.
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  if (target === null && openedOn !== null) setOpenedOn(null)
  else if (target !== null && openedOn === null) setOpenedOn(pathname)
  const stale = target !== null && openedOn !== null && openedOn !== pathname
  const live = target !== null && !stale
  const closed = target === null
  // The history index of the entry this hook pushed: closing on it is a step back, past it a replace.
  const pushed = useRef<number | null>(null)
  useEffect(() => {
    if (closed) pushed.current = null
  }, [closed])

  const write = (next: string | null, replace: boolean): void => {
    if (next === null) {
      field.clear({ replace: true })
      return
    }
    const { search } = field.link(next)
    void router.navigate({
      to: '.',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace,
      resetScroll: false,
    } as never)
  }

  const close = (): void => {
    const own = pushed.current
    pushed.current = null
    if (own === router.history.location.state.__TSR_index) {
      // The browser reports a step back later, when the discard is over: it is passed here instead.
      router.history.back({ ignoreBlocker: isDiscarding() })
      return
    }
    write(null, true)
  }

  const writeDock = (next: string | null): void => {
    if (next === null) {
      dockField.clear({ replace: true })
      return
    }
    const { search } = dockField.link(next)
    void router.navigate({
      to: '.',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true,
      resetScroll: false,
    } as never)
  }

  const pin = (): void => {
    if (target === null || !live || dockField === NO_DOCK) return
    pushed.current = null
    const docked = dockField.link(format(target)).search
    const cleared = field.link('').search
    void router.navigate({
      to: '.',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...docked, ...cleared }),
      replace: true,
      resetScroll: false,
    } as never)
  }

  // The latest of everything the document listeners read: they are installed once.
  const latest = useRef({
    kinds,
    value,
    write,
    close,
    open: live,
    dockValue,
    writeDock,
    docked: dockTarget !== null,
  })
  useIsomorphicLayoutEffect(() => {
    latest.current = {
      kinds,
      value,
      write,
      close,
      open: live,
      dockValue,
      writeDock,
      docked: dockTarget !== null,
    }
  })

  useEffect(() => {
    if (stale) field.clear({ replace: true })
  }, [stale, field])

  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      if (!isPlainClick(event)) return
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target !== '') return
      if (anchor.hasAttribute('download') || anchor.closest('[data-peek="off"]') !== null) return
      const url = new URL(anchor.href)
      if (url.origin !== window.location.origin) return
      const now = latest.current
      const matchers = Object.entries(now.kinds).map(([kind, path]) => matcherOf(kind, path))
      // The record's own page is the full view: its links go there (the peek opens over lists).
      // An open dock is the reader's chosen pane, so it takes the click on any page.
      if (
        !now.open &&
        !now.docked &&
        matchPath(matchers, router.state.location.pathname) !== null
      ) {
        return
      }
      const next = matchPath(matchers, routerPath(router, url))
      if (next === null) return
      // No stopPropagation: the link's own onClick still runs and sees the click as taken.
      event.preventDefault()
      if (now.docked) {
        if (now.dockValue !== format(next))
          requestLeave('dock', () => latest.current.writeDock(format(next)))
        return
      }
      if (now.open && now.value === format(next)) return
      if (now.open) {
        requestLeave('peek', () => latest.current.write(format(next), true))
        return
      }
      // Read before the write: with a history blocker mounted the push lands later.
      pushed.current = router.history.location.state.__TSR_index + 1
      now.write(format(next), false)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [router])

  // Escape dismisses a layer, not a command, so it is not a chord of the one binding path
  // (`shell/commands/bindings.ts`, on `@tanstack/react-hotkeys`, which `./router` never loads):
  // it must yield to an open popup and leave a field first, which a chord registry does not order.
  useEffect(() => {
    if (!live) return undefined
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      // In a field the first Escape leaves the field: a draft is not thrown away with the panel.
      if (isField(event.target)) {
        event.target.blur()
        return
      }
      if (document.querySelector(OTHER_POPUP) !== null) return
      requestLeave('peek', () => latest.current.close())
    }
    // key-listener: the open panel's own dismissal, not a command: a field keeps its first Escape
    // and an open popup its own, and the palette's capture listener closes the palette first
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [live])

  const go = (id: string): void => {
    if (target === null || !live || id === target.id) return
    write(format({ kind: target.kind, id }), true)
  }

  const open = live ? target : null
  return {
    open: open as PeekTarget<keyof K & string> | null,
    close,
    fullPage: targetOf(kinds, open),
    fullPageHref: pageOf(router, kinds, open),
    pin,
    go,
    dock: {
      open: dockTarget as PeekTarget<keyof K & string> | null,
      close: () => writeDock(null),
      fullPage: targetOf(kinds, dockTarget),
      fullPageHref: pageOf(router, kinds, dockTarget),
    },
  }
}

/**
 * The record's own page as a target: its kind's route with the id as `$id`. The pattern is the
 * app's own route path (`/issues/$id`), so the router builds and checks the link; the cast is the
 * one place a runtime pattern meets `navTarget`'s compile-time check.
 */
function targetOf(kinds: PeekKinds, target: PeekTarget | null): NavTarget | null {
  const path = target === null ? undefined : kinds[target.kind]
  if (path === undefined || target === null) return null
  return navTarget({ to: path, params: { id: target.id } } as never)
}

/**
 * The record's own page as the address the router publishes: `/issues/12` for `issue/12`, with the
 * router's basepath and rewrite applied (`/demo/issues/12`); `null` for no record. The search is cut
 * off: the store's middleware retains the peek's own params on every built link, and a copied page
 * must not reopen the peek.
 */
function pageOf(router: AnyRouter, kinds: PeekKinds, target: PeekTarget | null): string | null {
  const path = target === null ? undefined : kinds[target.kind]
  if (path === undefined || target === null) return null
  return router
    .buildLocation({ to: path, params: { id: target.id } } as never)
    .publicHref.replace(/[?#].*/, '')
}
