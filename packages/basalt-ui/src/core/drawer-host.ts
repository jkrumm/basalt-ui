/**
 * Where a Base UI dialog portals while a drawer is up. The drawer sits in the top layer, and a modal
 * one makes everything outside its content inert, so a dialog in `body` would be hidden or dead.
 * Gone with Base UI's Dialog.
 */
import { createContext, useEffect, useState } from 'react'

/** Not a picker's list sheet: it closes with the pick, and would take a question asked by it along. */
const OPEN = '[data-slot="drawer-content"]:not([data-ending-style], [data-list-sheet])'

/** A modal drawer first, since it leaves all else inert; a modeless one still covers `body`. */
const topDrawer = (): HTMLElement | null => {
  if (typeof document === 'undefined') return null
  const open = [...document.querySelectorAll<HTMLElement>(OPEN)]
  return open.findLast((el) => el.getAttribute('aria-modal') === 'true') ?? open.at(-1) ?? null
}

/** The drawer a dialog root opened over, for its content's portal. `null`: Base UI's own choice. */
export const DrawerHostContext = createContext<HTMLElement | null>(null)

/** The host's sheet closed in the same update that opened the dialog, or closes under it. */
const leaving = (host: HTMLElement): boolean =>
  !host.isConnected || host.hasAttribute('data-ending-style')

/**
 * The drawer on top as `open` turns true, kept until the next open. A drawer that starts to
 * close under an open dialog gives it up, or the dialog would leave with it.
 */
export function useDrawerHost(open: boolean): HTMLElement | null {
  const [held, setHeld] = useState<{ open: boolean; host: HTMLElement | null }>({
    open: false,
    host: null,
  })
  if (held.open !== open) setHeld({ open, host: open ? topDrawer() : held.host })
  useEffect(() => {
    const host = held.host
    if (!held.open || host === null) return undefined
    const check = (): void => {
      if (leaving(host)) setHeld({ open: true, host: null })
    }
    check()
    if (typeof MutationObserver === 'undefined') return undefined
    const observer = new MutationObserver(check)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-ending-style'],
    })
    return () => observer.disconnect()
  }, [held])
  return held.host
}

/**
 * The ref of the wrapper inside that portal. Inside a drawer it takes the top layer itself, so the
 * dialog is neither clipped by the sheet's box nor drawn under it.
 */
export function raiseOverDrawer(el: HTMLElement | null): void {
  if (el === null || el.closest('[data-slot="drawer-content"]') === null) return
  if (typeof el.showPopover !== 'function') return
  el.setAttribute('popover', 'manual')
  el.className =
    'fixed inset-0 m-0 size-full max-h-none max-w-none overflow-visible border-0 bg-transparent p-0'
  el.showPopover()
}
