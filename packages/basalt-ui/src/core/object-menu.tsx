/**
 * The menu of one object (a row, an event, a nav item, a card): a right click, a long press and
 * Shift+F10 or the context-menu key on it open its actions and the standard items. The popup loads
 * on the first intent, so a part with no open costs a few handlers.
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import type { ComponentType, ReactElement, ReactNode, TouchEvent } from 'react'
import { anchorOf, useContextTrigger } from './context-trigger'
import type { ContextHit, ContextPoint, ContextTriggerProps } from './context-trigger'
import type { Action, MenuEntry } from './action'
import { ActionRunScope } from './action-run'
import type { ObjectMenuPopupProps } from './object-menu-popup'
import { popupHostFor } from './popup-events'

/** The popup's loader. A test swaps `load` to delay the chunk. */
export const objectMenuChunk: {
  load: () => Promise<{ ObjectMenuPopup: ComponentType<ObjectMenuPopupProps> }>
} = { load: () => import('./object-menu-popup') }

/** A lazily loaded popup: its module's loader. */
export type PopupChunk<P> = { load: () => Promise<{ ObjectMenuPopup: ComponentType<P> }> }

type MenuPopup<P> = {
  Popup: ComponentType<P> | null
  load: (failed?: () => void) => void
}

/** The loaded popup and its loader, for a part that draws it from its own open state. */
export function useObjectMenuPopup(): MenuPopup<ObjectMenuPopupProps>
export function useObjectMenuPopup<P>(chunk: PopupChunk<P> | undefined): MenuPopup<P>
export function useObjectMenuPopup<P>(
  chunk: PopupChunk<P> = objectMenuChunk as unknown as PopupChunk<P>,
): MenuPopup<P> {
  // The chunk asked for last: a part whose menu gains a submenu loads the popup that draws it.
  const requested = useRef<PopupChunk<P> | null>(null)
  const [Popup, setPopup] = useState<ComponentType<P> | null>(null)
  // A preload asks without a callback; an open that joins it in flight still hears its failure.
  const onFailed = useRef<(() => void) | undefined>(undefined)
  return {
    Popup,
    load: (failed) => {
      if (failed !== undefined) onFailed.current = failed
      if (requested.current === chunk) return
      requested.current = chunk
      chunk
        .load()
        .then((loaded) => {
          if (requested.current === chunk) setPopup(() => loaded.ObjectMenuPopup)
        })
        .catch(() => {
          if (requested.current !== chunk) return
          requested.current = null
          onFailed.current?.()
        })
    },
  }
}

/** The virtual anchor of a menu opened at a point. */
export function usePointAnchor(
  at: ContextPoint | null,
): { getBoundingClientRect: () => DOMRect } | null {
  return useMemo(
    () =>
      at === null
        ? null
        : {
            getBoundingClientRect: () =>
              DOMRect.fromRect({ x: at.x, y: at.y, width: 0, height: 0 }),
          },
    [at],
  )
}

export type ObjectMenuGroups = readonly (readonly Action[])[]

export type ObjectMenuOptions = {
  /** `false` for an object with no action and no target: it keeps the browser's menu. */
  enabled: boolean
  /** The menu's groups, read when it opens: what was hit and the part's own element. */
  groups: (hit: ContextHit) => readonly (readonly MenuEntry[])[]
  chords?: boolean | undefined
  /** Read-only lines above the first group (a row's facts). */
  lead?: ReactNode
  /**
   * The popup to load. The default draws plain actions; a part whose groups hold a submenu or a
   * ticked choice passes `cardMenuChunk`.
   */
  chunk?: PopupChunk<ObjectMenuPopupProps> | undefined
}

export type ObjectMenuTrigger = ContextTriggerProps & {
  /** While the menu is open: the part reads as selected. */
  'data-open'?: ''
}

/** The trigger props of one object and the popup they open. */
export function useObjectMenu({ enabled, groups, chords, lead, chunk }: ObjectMenuOptions): {
  trigger: ObjectMenuTrigger
  popup: ReactNode
  /** Opens the menu of an element focus never reaches (a row of a list driven from its field). */
  openOn: (host: Element) => void
  /** Closes it, for a part whose own surface closed under a menu still on its way. */
  close: () => void
} {
  const { Popup, load } = useObjectMenuPopup(chunk)
  const [state, setState] = useState<{
    at: ContextPoint
    groups: ObjectMenuPopupProps['groups']
    container: HTMLElement | null
  } | null>(null)
  const [open, setOpen] = useState(false)
  const openAt = (at: ContextPoint, hit: ContextHit): void => {
    const next = groups(hit)
    if (next.every((group) => group.length === 0)) return
    load(() => setOpen(false))
    setState({ at, groups: next, container: popupHostFor(hit.host) })
    setOpen(true)
  }
  const close = useCallback(() => setOpen(false), [])
  const props = useContextTrigger({ disabled: !enabled, onOpen: openAt })
  const anchor = usePointAnchor(state?.at ?? null)
  return {
    openOn: (host) => openAt(anchorOf(host), { target: host, host }),
    close,
    trigger: {
      ...props,
      onTouchStart: (event: TouchEvent) => {
        if (enabled) load()
        props.onTouchStart(event)
      },
      ...(open && { 'data-open': '' as const }),
    },
    popup:
      Popup !== null && state !== null && anchor !== null ? (
        <ActionRunScope>
          <Popup
            anchor={anchor}
            pointer
            open={open}
            onOpenChange={setOpen}
            groups={state.groups}
            chords={chords}
            {...(lead !== undefined && { lead })}
            {...(state.container !== null && { container: state.container })}
          />
        </ActionRunScope>
      ) : null,
  }
}

/**
 * `useObjectMenu` for an object drawn in a map: `children` puts the trigger on its own element
 * (an `li`, a card). A link or button that takes no extra element wraps in a `contents` span.
 *
 * @example
 * <ObjectMenu enabled groups={({ host }) => [standard(elementTarget(host.querySelector('a')))]}>
 *   {(trigger) => <li {...trigger}>...</li>}
 * </ObjectMenu>
 */
export function ObjectMenu({
  children,
  ...options
}: ObjectMenuOptions & { children: (trigger: ObjectMenuTrigger) => ReactElement }): ReactElement {
  const { trigger, popup } = useObjectMenu(options)
  return (
    <>
      {children(trigger)}
      {popup}
    </>
  )
}
