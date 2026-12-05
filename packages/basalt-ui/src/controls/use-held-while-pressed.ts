/**
 * `useHeldWhilePressed`: a value that waits out a press. An error line that appears or leaves when a
 * field is left moves what lies below it between the press and the release, and the browser then drops
 * the click, so a first press on Save would send nothing. A change that lands while a pointer is down
 * shows once the click has been dispatched. Internal.
 */
import { useEffect, useState } from 'react'

let pressed = false
let lifting: ReturnType<typeof setTimeout> | undefined
let users = 0
const waiting = new Set<() => void>()

function press(): void {
  clearTimeout(lifting)
  pressed = true
}

/** The click follows its `mouseup` in the same task, so the release is the next one. */
function lift(): void {
  if (!pressed) return
  clearTimeout(lifting)
  lifting = setTimeout(() => {
    pressed = false
    const due = [...waiting]
    waiting.clear()
    for (const show of due) show()
  }, 0)
}

const HOLDS = ['pointerdown', 'mousedown']
// The last three end a press whose `mouseup` never comes.
const LIFTS = ['pointerup', 'mouseup', 'pointercancel', 'dragend', 'contextmenu']

/** A native popup (a `<select>` menu) can swallow the release: a move with no button down ends it. */
function move(event: Event): void {
  if ((event as PointerEvent).buttons === 0) lift()
}

/**
 * One set of window listeners while any value is held this way, in the capture phase so a handler
 * that stops the event cannot hide it. A tap sends its mouse events after `pointerup`, and the blur
 * with them, so `mousedown` holds again.
 */
function listen(): () => void {
  if (users++ === 0) {
    for (const type of HOLDS) window.addEventListener(type, press, true)
    for (const type of LIFTS) window.addEventListener(type, lift, true)
    window.addEventListener('blur', lift)
    window.addEventListener('pointermove', move, true)
  }
  return () => {
    if (--users > 0) return
    for (const type of HOLDS) window.removeEventListener(type, press, true)
    for (const type of LIFTS) window.removeEventListener(type, lift, true)
    window.removeEventListener('blur', lift)
    window.removeEventListener('pointermove', move, true)
    clearTimeout(lifting)
    pressed = false
  }
}

export function useHeldWhilePressed<T>(value: T): T {
  const [shown, setShown] = useState(value)
  useEffect(listen, [])
  useEffect(() => {
    const show = (): void => {
      setShown(() => value)
    }
    if (!pressed) {
      show()
      return undefined
    }
    waiting.add(show)
    return () => {
      waiting.delete(show)
    }
  }, [value])
  return shown
}
