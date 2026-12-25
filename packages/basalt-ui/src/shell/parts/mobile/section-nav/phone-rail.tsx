/**
 * More: the whole app slides to the right and reveals the rail behind it, as the desktop shows it
 * (the workspace switcher, favorites, every section, the blocks, settings and account), then the
 * `mobile: 'more'` global actions, with search pinned at its foot in thumb reach instead of at the
 * rail's top. The slide is the shell root's `translate`, a CSS transition on `--basalt-phone-rail-x`, so a tap that lands
 * mid-motion reverses it from where it is. The shifted app is one target: a tap returns it, and a
 * drag to the left follows the finger and returns it once it passes a quarter of the rail's width.
 *
 * The rail is the desktop part itself, at the desktop's row height and paddings. A tap on any link in
 * it navigates and returns the app in the same motion, one on the current route included; Escape and
 * the back gesture (a `popstate`) return it too.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent, ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { focusBack, focusLost } from '../../../../common/focus'
import { cn } from '../../../../core/cn'
import { useSizeClass } from '../../../../page/use-size-class'
import { Rail } from '../../rail'
import { WorkspaceMenu } from '../../workspace-switcher'
import type { PhoneNavProps } from './host'
import { PhoneActions } from './phone-actions'
import { SearchGlyph } from './parts'
import { SAFE } from './safe'
import { useMessages } from '../../../../core/messages/use-messages'
import { shell } from '../../../../core/messages/shell'
import { common } from '../../../../core/messages/common'

/** The spring settles in 500 ms: the rail stays drawn that long after More closes, then goes. */
const SLIDE_MS = 600

/** A drag past this share of the rail's width returns the app; a shorter one springs back. */
const RETURN_SHARE = 0.25
/** Movement under this many px is a tap. */
const TAP_SLOP = 6
/** On `<html>` and `<body>` while the app is slid aside: either alone leaves the page zoomable. */
const CLIP = 'overflow-x-hidden'

const never = (): (() => void) => () => {}

/** False on the server and while hydrating, true after: the rail is a portal, so it is drawn on the client only. */
const useClient = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

const shellOf = (el: Element | null): HTMLElement | null =>
  el?.closest<HTMLElement>('[data-slot="shell"]') ?? null

/**
 * Escape and the shifted app close More without going anywhere, so focus goes back to the More
 * button: a frame later, and only if it is still in the rail or fell to the document. A link and the
 * back gesture are not here; the shell puts focus on the new page.
 */
function returnToMore(anchor: HTMLElement | null, rail: HTMLElement | null, byKey: boolean): void {
  requestAnimationFrame(() => {
    if (!focusLost() && rail?.contains(document.activeElement) !== true) return
    const more = shellOf(anchor)?.querySelector<HTMLElement>('[data-slot="shell-phone-more"]')
    if (more) focusBack(more, byKey)
  })
}

export function PhoneRail({
  open,
  onOpenChange,
  anchor,
  props,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Any element inside the shell root: the root is what slides. */
  anchor: HTMLElement | null
  props: PhoneNavProps
}): ReactElement | null {
  const t = useMessages(shell, common)
  const panel = useRef<HTMLElement | null>(null)
  const drag = useRef<{ x: number; dx: number } | null>(null)
  // The rail is drawn while More is open and while it slides away, not behind the app all day: a
  // closed phone has no second copy of the nav for a page to find.
  const [lingering, setLingering] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    setLingering(!open)
  }
  useEffect(() => {
    if (!lingering) return undefined
    const timer = setTimeout(() => setLingering(false), SLIDE_MS)
    return () => clearTimeout(timer)
  }, [lingering])
  const drawn = open || lingering

  const client = useClient()
  const compact = useSizeClass() === 'compact'

  // The slid app reaches past the screen's edge: unclipped, a phone zooms the whole page out to fit
  // it as soon as something in the rail takes focus (a menu, a popover). Classes, not inline styles:
  // a modal's scroll lock saves and restores those.
  useEffect(() => {
    if (!drawn || !compact) return undefined
    const added = [document.documentElement, document.body].filter(
      (el) => !el.classList.contains(CLIP),
    )
    for (const el of added) el.classList.add(CLIP)
    return () => {
      for (const el of added) el.classList.remove(CLIP)
    }
  }, [drawn, compact])

  // The shell root is outside React's reach from here: its slide is set on the element itself.
  useEffect(() => {
    const shell = shellOf(anchor)
    if (shell === null) return undefined
    const width = panel.current?.offsetWidth ?? 0
    shell.style.setProperty('--basalt-phone-rail-x', open ? `${width}px` : '0px')
    if (open) shell.setAttribute('data-phone-rail', '')
    else shell.removeAttribute('data-phone-rail')
    if (open) panel.current?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true })
    return undefined
  }, [open, anchor])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      onOpenChange(false)
      returnToMore(anchor, panel.current, true)
    }
    // key-listener: the More rail's own dismissal while it is open, not a command
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onOpenChange, anchor])

  // The back gesture steps the history back: More goes with it rather than staying over the old page.
  useEffect(() => {
    if (!open) return undefined
    const onBack = (): void => onOpenChange(false)
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [open, onOpenChange])

  // A link in the rail navigates through its own router anchor; this only returns the app, so the
  // current route's own link closes More too. On the document, like Escape: the panel is a landmark.
  useEffect(() => {
    if (!open) return undefined
    const onClick = (event: MouseEvent): void => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (link !== null && panel.current?.contains(link) === true) onOpenChange(false)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [open, onOpenChange])

  const width = (): number => panel.current?.offsetWidth ?? 0
  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    drag.current = { x: event.clientX, dx: 0 }
    event.currentTarget.setPointerCapture(event.pointerId)
    shellOf(anchor)?.setAttribute('data-phone-dragging', '')
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const state = drag.current
    if (state === null) return
    state.dx = Math.min(0, event.clientX - state.x)
    shellOf(anchor)?.style.setProperty('--basalt-phone-rail-x', `${width() + state.dx}px`)
  }
  const onPointerUp = (): void => {
    const state = drag.current
    drag.current = null
    const shell = shellOf(anchor)
    shell?.removeAttribute('data-phone-dragging')
    if (state === null) return
    const tap = Math.abs(state.dx) < TAP_SLOP
    if (tap || -state.dx > width() * RETURN_SHARE) {
      onOpenChange(false)
      returnToMore(anchor, panel.current, false)
      return
    }
    shell?.style.setProperty('--basalt-phone-rail-x', `${width()}px`)
  }

  const search = props.search
  // The rail is on screen beside the page from `md`: no second copy of it behind the app there.
  if (!client || !compact) return null
  return (
    <>
      {open && (
        // The shifted app: one target that returns it. Inside the shell root, so it slides with it.
        <div
          aria-hidden="true"
          data-slot="shell-phone-rail-scrim"
          className="fixed inset-0 z-overlay touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      )}
      {createPortal(
        <aside
          ref={panel}
          data-slot="shell-phone-rail"
          aria-label={t('common.more')}
          inert={!open}
          className={cn(
            SAFE,
            'fixed inset-y-0 start-0 z-0 flex w-[min(85vw,20rem)] flex-col gap-1 bg-background md:hidden',
            'pt-(--basalt-phone-safe-t) pb-(--basalt-phone-safe-b) ps-(--basalt-phone-safe-l)',
            // A closed rail is an empty panel behind the app, which a translucent frame would show.
            props.material === 'glass' && !drawn && 'invisible',
          )}
        >
          {drawn && (
            <>
              {props.workspace !== undefined && (
                <div className="shrink-0 px-1.5 pt-2">
                  <WorkspaceMenu workspace={props.workspace} className="w-full" />
                </div>
              )}
              <div className="min-h-0 flex-1">
                <Rail
                  runtime={props.runtime}
                  brand={props.brand}
                  badges={props.badges}
                  blocks={props.blocks}
                  settings={props.settings}
                  account={props.account}
                  search={undefined}
                  workspace={props.workspace}
                  columnInline
                />
              </div>
              <PhoneActions actions={props.globalActions} close={() => onOpenChange(false)} />
              {/* Search sits at the foot, where the thumb is: the rail's own row is at the top of a tall screen. */}
              {search !== undefined && (
                <div className="shrink-0 px-1.5 pb-1">
                  <button
                    type="button"
                    data-slot="shell-phone-search"
                    className="flex min-h-11 w-full touch-manipulation items-center gap-3 rounded-ctrl border border-border bg-card px-3 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-ring"
                    onClick={() => {
                      onOpenChange(false)
                      search.onOpen()
                    }}
                  >
                    <SearchGlyph className="size-5" />
                    {t('common.search')}
                  </button>
                </div>
              )}
            </>
          )}
        </aside>,
        document.body,
      )}
    </>
  )
}
