/**
 * The signal that moves the section bar out of the way: a text field has focus, so the
 * software keyboard is up.
 *
 * The keyboard is read from FOCUS, not from `visualViewport`: iOS Safari resizes only the visual
 * viewport and Chrome on Android the layout one, so a size read means two code paths, while a
 * focused text field is the one fact both share, and a headless test can produce it.
 */
import { useEffect, useState } from 'react'
import { inAnchoredPopup, isTextField, keyboardCanOpen } from '../../../../core/keyboard'

/** Whether focusing `el` raises the software keyboard (or the OS picker, for a select). */
export function raisesKeyboard(el: Element | null): boolean {
  return el instanceof HTMLSelectElement || isTextField(el)
}

/** True while a text field has focus, outside an anchored popup ({@link inAnchoredPopup}). */
export function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false)
  useEffect(() => {
    const read = (): void => {
      const active = document.activeElement
      const field = raisesKeyboard(active) && !inAnchoredPopup(active)
      setUp((was) => field && (was || keyboardCanOpen()))
    }
    // Read once the focus move settles: `focusout` fires before focus lands on the next element, and a
    // popup's `autoFocus` field takes focus before the popup is placed ({@link inAnchoredPopup}).
    const later = (): void => void queueMicrotask(read)
    document.addEventListener('focusin', later)
    document.addEventListener('focusout', later)
    // a tap on a field that already has focus (an `autoFocus` on load) raises the keyboard now
    document.addEventListener('click', read)
    read()
    return () => {
      document.removeEventListener('focusin', later)
      document.removeEventListener('focusout', later)
      document.removeEventListener('click', read)
    }
  }, [])
  return up
}
