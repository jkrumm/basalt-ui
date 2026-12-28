import { useEffect } from 'react'

/** The `<input type>` values that open no software keyboard. */
const NO_KEYBOARD = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

/** Whether focus in `el` raises a software keyboard: a writable text input, a textarea, an editable region. */
export function isTextField(el: Element | null): boolean {
  if (el === null) return false
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled
  if (el instanceof HTMLInputElement)
    return !NO_KEYBOARD.has(el.type) && !el.readOnly && !el.disabled
  return el instanceof HTMLElement && el.isContentEditable
}

/**
 * Whether `el` sits in an anchored popup (Base UI writes both attributes on its positioner and popup),
 * not in a dialog or a sheet. Such a field (a picker's search) does not move the section bar: the popup
 * floats above the page, and hiding the bar under it would grow the page and move the popup's own anchor.
 */
export function inAnchoredPopup(el: Element | null): boolean {
  return el !== null && el.closest('[data-side][data-align]') !== null
}

/**
 * Whether a focus that lands now can bring the software keyboard with it: the browser raises one only
 * while a tap or a key is fresh, so a field focused by `autoFocus` on load holds focus with no
 * keyboard. A tap on it then is read again (`click`). `true` where the browser cannot say.
 */
export function keyboardCanOpen(): boolean {
  return navigator.userActivation?.isActive !== false
}

/**
 * While a text field has focus under a coarse pointer, `<html>` carries `data-keyboard`; the shell
 * hides its bottom bar on the attribute so the bar steps out of the keyboard's way. Nothing else
 * moves: the browser scrolls the focused field into view, and a Sheet ends above the keyboard by UI
 * SDK's `--keyboard-inset` on the drawer's viewport. (A bottom padding by the keyboard's height was tried and
 * removed: iOS does not resize the layout viewport, so the padding showed as an empty block above
 * the keyboard.) The attribute is written to the element, not to React state: a keystroke re-renders
 * nothing.
 *
 * A field inside an anchored popup does not count ({@link inAnchoredPopup}).
 *
 * @example
 * useKeyboardInset()
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const el = document.documentElement
    // a test DOM without `matchMedia` (the jsdom lane) has no pointer to read
    if (typeof window.matchMedia !== 'function') return undefined
    const coarse = window.matchMedia('(pointer: coarse)')
    let timer: ReturnType<typeof setTimeout> | undefined
    const sync = (): void => {
      const active = document.activeElement
      const open =
        coarse.matches &&
        isTextField(active) &&
        !inAnchoredPopup(active) &&
        (el.hasAttribute('data-keyboard') || keyboardCanOpen())
      if (open) el.setAttribute('data-keyboard', '')
      else el.removeAttribute('data-keyboard')
    }
    // `focusout` fires while `activeElement` is still the body; the next field takes it a tick later.
    const later = (): void => {
      clearTimeout(timer)
      timer = setTimeout(sync, 0)
    }
    document.addEventListener('focusin', later)
    document.addEventListener('focusout', later)
    document.addEventListener('click', later)
    sync()
    return () => {
      clearTimeout(timer)
      document.removeEventListener('focusin', later)
      document.removeEventListener('focusout', later)
      document.removeEventListener('click', later)
      el.removeAttribute('data-keyboard')
    }
  }, [])
}
