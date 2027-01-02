import { LIST_POPUP } from './list-popup'
import { isMenuKey } from './menu-key'
import { CONTEXT_OPEN } from './popup-place'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, TouchEvent } from 'react'

/** Where a context menu opens: viewport coordinates, the pointer or the focused element. */
export type ContextPoint = { x: number; y: number }

/** What a trigger was asked on: the element hit and the trigger's own element. */
export type ContextHit = {
  target: Element
  host: Element
  /** Where the pointer or the finger was; absent for a key. */
  at?: { x: number; y: number }
}

/** How long a finger rests on a part before it opens its menu. */
export const LONG_PRESS_MS = 500
/** How far a finger may drift before the press is a scroll or a drag instead. */
const MOVE_SLOP = 10
/** A long press ends with a click the page never meant; swallow it for this long. */
const CLICK_SHADOW_MS = 400

/** What every handler reads, so a React event and a native one fit the same function. */
type Evt = {
  target: EventTarget | null
  currentTarget: EventTarget | null
  preventDefault(): void
  stopPropagation(): void
}
type PointerEvt = Evt & { shiftKey: boolean; clientX: number; clientY: number }
type PressEvt = PointerEvt & { button: number; ctrlKey: boolean }
type KeyEvt = Evt & { key: string; shiftKey: boolean }
type TouchEvt = Evt & { touches: ArrayLike<{ clientX: number; clientY: number }> }

/**
 * Fields and editable text keep the browser's own menu (paste, spell check): ours has no use
 * there. Buttons, checkboxes and the rest of a row's controls are the row's.
 */
const EDITABLE =
  'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="range"], [type="color"], [type="file"])'

const isEditable = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(EDITABLE) !== null

/** Prose and code keep the browser's menu: selecting and copying are the native feel there. */
const NATIVE_TEXT = '.basalt-prose, pre, code, [data-slot="code-block"]'

/**
 * A control with a press of its own (a resize handle), which a resting finger must not open over; the
 * menu key on it still answers.
 */
const OPTED_OUT = '[data-context-native]'

/** Whether the point of a right click or a press is on text the reader has selected. */
function onSelection(target: Element, at: ContextPoint): boolean {
  const selection = target.ownerDocument.defaultView?.getSelection?.()
  if (selection === null || selection === undefined || selection.isCollapsed) return false
  for (let i = 0; i < selection.rangeCount; i++) {
    for (const rect of selection.getRangeAt(i).getClientRects?.() ?? []) {
      if (at.x >= rect.left && at.x <= rect.right && at.y >= rect.top && at.y <= rect.bottom) {
        return true
      }
    }
  }
  return false
}

/**
 * The browser keeps its menu: in a field, and in prose or code that sits inside the trigger. A part
 * drawn within an article still answers: only the text between the target and the part counts.
 */
function isNative({ target, host }: ContextHit): boolean {
  if (isEditable(target)) return true
  const text = target.closest(NATIVE_TEXT)
  return text !== null && text !== host && host.contains(text)
}

const hasOwnPress = ({ target }: ContextHit): boolean => target.closest(OPTED_OUT) !== null

/** The hit of an event that is this trigger's own. */
const hitOf = (e: Evt): ContextHit | null =>
  inside(e) ? { target: e.target as Element, host: e.currentTarget as Element } : null

/**
 * The event is this trigger's: it came from inside its own DOM (not a popup drawn in it or one that
 * bubbles to it), and no more specific trigger sits between the target and it. A card that holds a table
 * with row menus yields to the row; a trigger that opted out marks nothing, so the card still answers.
 */
const inside = (e: Evt): boolean => {
  const { currentTarget: host, target } = e
  if (!(host instanceof Element) || !(target instanceof Element) || !host.contains(target)) {
    return false
  }
  // A definition's panel is a popup like a portalled one, though it sits in the host's DOM (a column head).
  if (target.closest('[data-info-panel]') !== null) return false
  // A list or menu popup is drawn inside whatever holds its trigger; its rows are not the host's surface.
  // A trigger that is itself a row of such a list (the palette's) still answers.
  const list = target.closest(LIST_POPUP)
  if (list !== null && list !== host && host.contains(list)) return false
  const menu = target.closest('[data-slot="menu-content"]')
  if (menu !== null && menu !== host && host.contains(menu)) return false
  const nearest = target.closest('[data-context-trigger]')
  return nearest === null || nearest === host || !host.contains(nearest)
}

/** The browser's own menu for a modifier right click (Shift), the way a native menu yields to it. */
const wantsBrowserMenu = (e: PointerEvt): boolean => e.shiftKey

/** Where a menu opened by a key stands: just inside the top-left corner of what has focus. */
export function anchorOf(target: EventTarget | null): ContextPoint {
  if (!(target instanceof Element)) return { x: 0, y: 0 }
  const rect = target.getBoundingClientRect()
  return { x: rect.left + Math.min(16, rect.width / 2), y: rect.top + Math.min(28, rect.height) }
}

export type ContextOptions = {
  /** Called with the point the menu opens at and what was hit. */
  onOpen(at: ContextPoint, hit: ContextHit): void
  /** True while the part opts out: every event falls through to the browser. */
  disabled: boolean
}

/** The handlers a trigger needs, as plain functions over event shapes both React and the DOM share. */
export type ContextHandlers = {
  mousedown(e: PressEvt): void
  contextmenu(e: PointerEvt): void
  keydown(e: KeyEvt): void
  touchstart(e: TouchEvt): void
  touchmove(e: TouchEvt): void
  touchend(e: Evt): void
  touchcancel(): void
  clickCapture(e: Evt): void
  /** Stops a pending long press; call it when the trigger goes away. */
  dispose(): void
}

/**
 * The one reading of "this part opens its menu": a right click, the context-menu key or Shift+F10
 * on the focused part, and a long press on touch. It yields to the browser for a modifier right
 * click, inside a field, in prose and code, and on selected text. Framework-free so the lazy card menu and the native-popover card menu
 * share it with the React primitive.
 *
 * @example
 * const h = contextHandlers(() => ({ onOpen: (at) => show(at), disabled: false }))
 * card.addEventListener('contextmenu', h.contextmenu)
 */
export function contextHandlers(read: () => ContextOptions): ContextHandlers {
  let timer: ReturnType<typeof setTimeout> | undefined
  let start: ContextPoint | null = null
  let shadow = false
  let shadowTimer: ReturnType<typeof setTimeout> | undefined

  /** Whether the right press that is under way began on the reader's own selection. */
  let pressedOnSelection: boolean | undefined

  const endShadow = (): void => {
    shadow = false
  }
  // Counts from the release: while the finger is down, however long, its release must stay no tap.
  const expireShadow = (): void => {
    if (!shadow) return
    clearTimeout(shadowTimer)
    shadowTimer = setTimeout(endShadow, CLICK_SHADOW_MS)
  }

  const cancel = (): void => {
    clearTimeout(timer)
    timer = undefined
    start = null
  }
  const open = (at: ContextPoint, hit: ContextHit): void => {
    hit.target.dispatchEvent(new CustomEvent(CONTEXT_OPEN, { bubbles: true }))
    read().onOpen(at, hit)
  }

  return {
    mousedown(e) {
      // Read now: WebKit on macOS selects the word under a right click before `contextmenu`.
      const opens = e.button === 2 || (e.button === 0 && e.ctrlKey)
      pressedOnSelection =
        opens && e.target instanceof Element
          ? onSelection(e.target, { x: e.clientX, y: e.clientY })
          : undefined
    },
    contextmenu(e) {
      const pressed = pressedOnSelection
      pressedOnSelection = undefined
      const hit = hitOf(e)
      const at = { x: e.clientX, y: e.clientY }
      if (read().disabled || hit === null || wantsBrowserMenu(e)) return
      if (isNative(hit) || hasOwnPress(hit) || (pressed ?? onSelection(hit.target, at))) return
      e.preventDefault()
      e.stopPropagation()
      // A selection the press itself made is not the reader's: take it back.
      if (pressed === false && onSelection(hit.target, at)) {
        hit.target.ownerDocument.defaultView?.getSelection?.()?.removeAllRanges()
      }
      open(at, { ...hit, at })
    },
    keydown(e) {
      if (read().disabled || !isMenuKey(e)) return
      const hit = hitOf(e)
      if (hit === null || isNative(hit)) return
      e.preventDefault()
      e.stopPropagation()
      open(anchorOf(e.target), hit)
    },
    touchstart(e) {
      cancel()
      const touch = e.touches[0]
      if (read().disabled || e.touches.length !== 1 || touch === undefined) return
      const hit = hitOf(e)
      if (hit === null || isNative(hit) || hasOwnPress(hit)) return
      const at = { x: touch.clientX, y: touch.clientY }
      start = at
      timer = setTimeout(() => {
        timer = undefined
        shadow = true
        // The next press, wherever it lands (the menu draws outside the trigger), ends the shadow: a
        // menu item's Open clicks the link inside the trigger and must reach it.
        globalThis.addEventListener?.('pointerdown', endShadow, { capture: true, once: true })
        clearTimeout(shadowTimer)
        open(at, { ...hit, at })
      }, LONG_PRESS_MS)
    },
    touchmove(e) {
      const touch = e.touches[0]
      if (start === null || touch === undefined) return
      if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > MOVE_SLOP) cancel()
    },
    touchend(e) {
      cancel()
      if (shadow) e.preventDefault()
      expireShadow()
    },
    touchcancel() {
      cancel()
      expireShadow()
    },
    clickCapture(e) {
      // A click in the portalled menu bubbles through this tree: it is the menu's, not the press's.
      const { target, currentTarget: host } = e
      if (!shadow || !(host instanceof Element) || !host.contains(target as Node | null)) return
      shadow = false
      e.preventDefault()
      e.stopPropagation()
    },
    dispose() {
      cancel()
      globalThis.removeEventListener?.('pointerdown', endShadow, { capture: true })
      clearTimeout(shadowTimer)
    },
  }
}

/**
 * Attaches `contextHandlers` to a DOM element for a part that has no React trigger (the native
 * popover of `CardMenu`). Returns the cleanup.
 *
 * @example
 * useEffect(() => bindContextTrigger(card, contextHandlers(options)), [])
 */
export function bindContextTrigger(host: HTMLElement, h: ContextHandlers): () => void {
  const listeners: [string, (e: never) => void, AddEventListenerOptions][] = [
    ['mousedown', h.mousedown, { capture: true }],
    ['contextmenu', h.contextmenu, {}],
    // key-listener: on the part itself, the context-menu key and Shift+F10 open its menu, as a right click does
    ['keydown', h.keydown, {}],
    ['touchstart', h.touchstart, { passive: true }],
    ['touchmove', h.touchmove, { passive: true }],
    ['touchend', h.touchend, {}],
    ['touchcancel', h.touchcancel, {}],
    ['click', h.clickCapture, { capture: true }],
  ]
  for (const [type, fn, opts] of listeners) host.addEventListener(type, fn as EventListener, opts)
  return () => {
    for (const [type, fn, opts] of listeners) {
      host.removeEventListener(type, fn as EventListener, opts)
    }
    h.dispose()
  }
}

/** The props a React element takes to be a context-menu trigger. */
export type ContextTriggerProps = {
  onMouseDownCapture: (e: MouseEvent) => void
  onContextMenu: (e: MouseEvent) => void
  onKeyDown: (e: KeyboardEvent) => void
  onTouchStart: (e: TouchEvent) => void
  onTouchMove: (e: TouchEvent) => void
  onTouchEnd: (e: TouchEvent) => void
  onTouchCancel: () => void
  onClickCapture: (e: MouseEvent) => void
  /** Marks an enabled trigger: no iOS callout on a long press, and a trigger above it yields to it. */
  'data-context-trigger'?: ''
}

/**
 * `contextHandlers` as props for a React element. `onOpen` and `disabled` are read at event time, so
 * an inline function is fine.
 *
 * @example
 * const trigger = useContextTrigger({ onOpen: setAt })
 * return <div {...trigger}>...</div>
 */
export function useContextTrigger(options: {
  onOpen(at: ContextPoint, hit: ContextHit): void
  disabled?: boolean | undefined
}): ContextTriggerProps {
  const latest = useRef(options)
  // Events read the options of the last commit, so an inline `onOpen` is fine.
  useEffect(() => {
    latest.current = options
  })
  // oxlint-disable-next-line react/refs -- read when an event fires, never during render
  const [h] = useState(() =>
    contextHandlers(() => ({ ...latest.current, disabled: latest.current.disabled === true })),
  )
  useEffect(() => h.dispose, [h])
  return {
    onMouseDownCapture: h.mousedown,
    onContextMenu: h.contextmenu,
    onKeyDown: h.keydown,
    onTouchStart: h.touchstart,
    onTouchMove: h.touchmove,
    onTouchEnd: h.touchend,
    onTouchCancel: h.touchcancel,
    onClickCapture: h.clickCapture,
    ...(options.disabled !== true && { 'data-context-trigger': '' as const }),
  }
}
