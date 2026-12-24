/**
 * The shell's route accessibility: the skip link, the polite route announcer and the document title.
 * Consumers cannot forget any of them because `AppShell` renders them (concept decision 12).
 *
 * The router ships no `aria-live` anywhere, so a navigation is silent to a screen reader until the
 * announcer says the new page's title. It reacts to a pathname change only: a search-only change
 * (a filter, a tab) keeps the same page and says nothing.
 */
import { useRouter, useRouterState } from '@tanstack/react-router'
import type { AnyRouter } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactElement } from 'react'
import {
  SHELL_MAIN_ID,
  focusLost,
  focusMain,
  focusMainWhenClear,
  overlayOpen,
  takeMainFocusRequest,
  trackInputModality,
} from '../../common/focus'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { useMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'

export { SHELL_MAIN_ID }

/**
 * The document title: the page's title, a separator and the brand, with a live count ahead of it
 * when the shell is given one: `(3) Needs you · Factory`. One write, so no second writer.
 */
export function composeTitle(page: string | undefined, brand: string, count?: number): string {
  const name = page === undefined || page === '' ? brand : `${page} · ${brand}`
  return count === undefined ? name : `(${count}) ${name}`
}

/**
 * The first focusable element of the page. It is hidden until focused, then jumps to `Main`, which
 * takes focus itself (`tabindex="-1"`) so the next Tab starts inside the content.
 */
export function SkipLink(): ReactElement {
  const t = useMessages(shell)
  const jump = (event: MouseEvent<HTMLAnchorElement>): void => {
    const main = document.getElementById(SHELL_MAIN_ID)
    if (main === null) return
    event.preventDefault()
    main.focus()
  }
  return (
    <a
      data-slot="shell-skip"
      href={`#${SHELL_MAIN_ID}`}
      onClick={jump}
      className="sr-only rounded-ctrl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-overlay focus-ring"
    >
      {t('shell.skip')}
    </a>
  )
}

/** The polite live region. Its text is set once per page change and is never visible. */
export function RouteAnnouncer({ message }: { message: string }): ReactElement {
  return (
    <output data-slot="shell-announcer" aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </output>
  )
}

/**
 * Says `title` (the composed page title, whatever `document.title` holds) after a pathname change,
 * never on the first render and never for a search-only change. It reads the value one frame later:
 * by then the new page's `PageBar` has claimed its title and the shell has composed it.
 */
export function useRouteAnnouncement(pathname: string, title: string): string {
  const [message, setMessage] = useState('')
  const seen = useRef(pathname)
  const latest = useRef(title)
  useIsomorphicLayoutEffect(() => {
    latest.current = title
  })
  useEffect(() => {
    if (seen.current === pathname) return undefined
    seen.current = pathname
    // Cleared first: two pages that compose the same title must still change the region's text.
    let second = 0
    const first = requestAnimationFrame(() => {
      setMessage('')
      second = requestAnimationFrame(() => setMessage(latest.current))
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [pathname])
  return message
}

/**
 * Keeps `document.title` at `title`; `undefined` leaves it alone. The shell is its one writer. It
 * runs after every render on purpose, so another write (a route's `head`) does not stay.
 */
export function useDocumentTitle(title: string | undefined): void {
  useIsomorphicLayoutEffect(() => {
    if (title !== undefined && document.title !== title) document.title = title
  })
}

/**
 * Hands focus to `Main` after a pathname change that left it on `<body>`: the control that was
 * focused (a page action, a row) went away with the old page, and without this the next Tab starts
 * at the skip link. Focus that is somewhere real (the rail link just activated) stays where it is.
 * The hand-off draws a ring only when a key was used last (`focusMain`).
 *
 * A navigation that started from the palette or the section tray asked for the hand-off
 * (`requestMainFocus`): focus is then on a control the overlay returned it to, not on the new page,
 * so main takes it wherever it is, as soon as the navigation starts and the overlay has left (two
 * frames after, its own return having finished), not when the page arrives: a pending loader keeps
 * main focused and the arrival moves nothing. The pathname and `onResolved` paths below answer a
 * request the start did not see. Until that navigation resolves, a Tab stays on main: the outgoing
 * page is not tabbable and main has nothing after it, so the key would otherwise fall to `<body>`.
 *
 * A search-only change (the crumb parent going up from a selection) answers a pending request the
 * same way and is otherwise left alone: the filter that was just typed in keeps its focus. It is
 * read from the router's `onResolved` event, never from the render, so a filter write costs the
 * shell no render.
 */
export function useRouteFocus(pathname: string): void {
  const router = useRouter({ warn: false })
  const seen = useRef(pathname)
  useEffect(() => {
    if (seen.current === pathname) return undefined
    seen.current = pathname
    const requested = takeMainFocusRequest()
    let second = 0
    const first = requestAnimationFrame(() => {
      if (!requested) {
        if (focusLost()) focusMain()
        return
      }
      second = requestAnimationFrame(focusMain)
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [pathname])

  useEffect(() => {
    let second = 0
    const first = { id: 0 }
    let early = (): void => {}
    // True from a hand-off navigation's start to the router's next resolution.
    let jumping = false
    const r = router as AnyRouter | undefined
    // Registered before `holdTab`, so the Tab it holds already counts as a key when main takes focus.
    const stopModality = trackInputModality()
    // A navigation to another page that asked for the hand-off: main takes focus as the overlay
    // leaves, not when the page arrives, so a pending loader never leaves focus on `<body>`.
    const stopStart = r?.subscribe('onBeforeNavigate', (event) => {
      if (!event.pathChanged || !takeMainFocusRequest()) return
      early()
      early = focusMainWhenClear()
      jumping = true
    })
    // While such a jump loads, the outgoing page is not a place to Tab into and main has nowhere
    // after it to send focus: a Tab would land in the page about to leave, or fall to `<body>`.
    // Main keeps focus until the page arrives; an overlay still on screen keeps its own Tab.
    const holdTab = (event: KeyboardEvent): void => {
      if (!jumping || event.key !== 'Tab' || overlayOpen()) return
      event.preventDefault()
      focusMain()
    }
    // key-listener: focus management during a route change (a Tab held until main has focus), no command
    document.addEventListener('keydown', holdTab, true)
    const stopDone = r?.subscribe('onResolved', () => {
      jumping = false
    })
    const stop = r?.subscribe('onResolved', (event) => {
      if (event.fromLocation?.pathname !== event.toLocation.pathname) return
      if (event.fromLocation.href === event.toLocation.href || !takeMainFocusRequest()) return
      first.id = requestAnimationFrame(() => {
        second = requestAnimationFrame(focusMain)
      })
    })
    return () => {
      stopStart?.()
      stopDone?.()
      stop?.()
      stopModality()
      document.removeEventListener('keydown', holdTab, true)
      early()
      cancelAnimationFrame(first.id)
      cancelAnimationFrame(second)
    }
  }, [router])
}

/**
 * Tells a `Tree` when a navigation the reader made forward has rendered, so the row it revealed for
 * the new page is revealed again: the router's scroll restoration carries every scroller's position
 * over to the new entry and writes it back after render, on top of the reveal. Back and forward get
 * the start event alone and keep their restored positions.
 */
export function useRouteReveal(): void {
  const router = useRouter({ warn: false })
  useEffect(() => {
    const r = router as AnyRouter | undefined
    if (r === undefined) return undefined
    let forward = false
    const stopHistory = r.history.subscribe(({ action }: { action: { type: string } }) => {
      forward = action.type === 'PUSH' || action.type === 'REPLACE'
    })
    // Subscribed after the router's own restore handler, so this runs on the restored offsets.
    const stopStart = r.subscribe('onBeforeLoad', () => {
      document.dispatchEvent(new Event('basalt:navigation-start'))
    })
    const stopRendered = r.subscribe('onRendered', () => {
      if (forward) document.dispatchEvent(new Event('basalt:navigation-rendered'))
    })
    return () => {
      stopHistory()
      stopStart()
      stopRendered()
    }
  }, [router])
}

/**
 * How long a navigation may wait before main shows it: the router's `defaultPendingMs` (TanStack's
 * own default, 1000, where the app set none). True while a navigation has waited that long.
 */
export function useNavigationPending(pendingMs: number): boolean {
  // A navigation to another page, not a background reload or a search change: the shell re-renders
  // when this flips, and a widget write (a search-only navigation) must not cost it a render.
  const loading = useRouterState({
    select: (s) =>
      s.status === 'pending' &&
      s.resolvedLocation !== undefined &&
      s.resolvedLocation.pathname !== s.location.pathname,
  })
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!loading) return undefined
    const timer = setTimeout(() => setLate(true), pendingMs)
    return () => {
      clearTimeout(timer)
      setLate(false)
    }
  }, [loading, pendingMs])
  return loading && late
}
