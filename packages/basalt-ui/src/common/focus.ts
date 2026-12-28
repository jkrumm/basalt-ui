/** The `id` of the shell's one scrollport: the skip link's target and where lost focus lands. */
export const SHELL_MAIN_ID = 'shell-main'

/** Whether focus fell to the document: nothing is focused, or it is `<body>`. */
export function focusLost(): boolean {
  const active = document.activeElement
  return active === null || active === document.body
}

/** Set on a main that took a hand-off after a pointer or touch: `ShellMain` draws no ring on it. */
const QUIET_FOCUS = 'data-quiet-focus'

/** Whether the last input was a key. Neither at load nor after a tap or a click. */
let keyboardLast = false

const byKey = (): void => {
  keyboardLast = true
}
const byPointer = (): void => {
  keyboardLast = false
}

let trackers = 0

/** Follows whether a key or a pointer was used last, which `lastInputWasKey` reads. Returns the stop. */
export function trackInputModality(): () => void {
  trackers += 1
  // key-listener: which input was used last, for a returned focus ring; no key is read, no command
  document.addEventListener('keydown', byKey, true)
  document.addEventListener('pointerdown', byPointer, true)
  return () => {
    trackers -= 1
    // The listeners are shared: the last tracker takes them off.
    if (trackers > 0) return
    document.removeEventListener('keydown', byKey, true)
    document.removeEventListener('pointerdown', byPointer, true)
  }
}

/** Says which input a tracker that starts now missed: the one that started what it follows. */
export function noteInput(key: boolean): void {
  keyboardLast = key
}

/** Whether the last input seen was a key. */
export function lastInputWasKey(): boolean {
  return keyboardLast
}

/** Takes the mark off once focus has left; a window that loses focus keeps main the active element. */
function dropQuiet(event: Event): void {
  const main = event.target as Element
  if (document.activeElement !== main) main.removeAttribute(QUIET_FOCUS)
}

/**
 * Puts focus on `target` without scrolling. After a pointer it is marked quiet, so a target that
 * honours the mark (`data-quiet-focus:focus-visible:outline-none`) draws no ring.
 */
export function focusBack(target: HTMLElement, key: boolean): void {
  target.toggleAttribute(QUIET_FOCUS, !key)
  target.addEventListener('blur', dropQuiet)
  target.focus({ preventScroll: true })
}

/**
 * Puts focus on the shell's main (it has `tabindex="-1"`); without a shell there is nothing to do.
 * The ring is drawn only when a key was used last. WebKit focuses no link on a tap and then matches
 * `:focus-visible` for this programmatic focus, which would ring the whole work surface.
 */
export function focusMain(): void {
  const main = document.getElementById(SHELL_MAIN_ID)
  if (main === null) return
  focusBack(main, keyboardLast)
}

/** An overlay still on screen: the palette's dialog or the section tray, in or on its way out. */
const OVERLAY = '[data-slot="dialog-content"], [data-slot="drawer-content"]'

/** Whether an overlay is still on screen. */
export function overlayOpen(): boolean {
  return document.querySelector(OVERLAY) !== null
}

/**
 * Puts focus on main once no overlay is left and two frames have passed since, the overlay's own
 * focus return (to the control that opened it) having finished by then. It gives up waiting for the
 * overlay after `HAND_OFF_MS`. Returns the cancel.
 */
export function focusMainWhenClear(): () => void {
  const until = Date.now() + HAND_OFF_MS
  let clear = 0
  let frame = 0
  const tick = (): void => {
    if (document.querySelector(OVERLAY) !== null && Date.now() < until) {
      clear = 0
    } else if (++clear >= 2) {
      focusMain()
      return
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

/** How long a hand-off request waits for its navigation, in ms. */
const HAND_OFF_MS = 4000

let handOffAt = Number.NEGATIVE_INFINITY

/**
 * Marks the navigation about to start as one that leaves focus on a control that is not the new
 * page's (the palette's dialog, the section tray's row): the shell then hands focus to main once the
 * pathname changes, even though focus is not on `<body>`. A request no navigation answered within
 * `HAND_OFF_MS` lapses.
 */
export function requestMainFocus(): void {
  handOffAt = Date.now()
}

/** Whether a request is pending; reading it clears it. */
export function takeMainFocusRequest(): boolean {
  const pending = Date.now() - handOffAt <= HAND_OFF_MS
  handOffAt = Number.NEGATIVE_INFINITY
  return pending
}
