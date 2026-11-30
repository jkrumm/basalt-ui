import { useEffect } from 'react'
import type { RefObject } from 'react'
import { confirmsComposition } from '../core/commit-key'

/** Each character of `S`, as a union. */
type CharsOf<S extends string> = S extends `${infer C}${infer Rest}` ? C | CharsOf<Rest> : never

/** One key the reader presses to reach the search (`/`, a letter, a digit): a string of two keys does not compile. */
export type KeyChar = CharsOf<'/abcdefghijklmnopqrstuvwxyz0123456789'>

/** The search field the reader sees: a field below `@wide` is hidden by CSS, so it cannot take focus. */
function shownField(): HTMLInputElement | undefined {
  const fields = [
    ...document.querySelectorAll<HTMLInputElement>('[data-slot="page-bar-search"] input'),
  ]
  return fields.find((field) => field.getClientRects().length > 0) ?? fields[0]
}

/** Text entry the reader types into, through shadow roots: the key is then text, not a shortcut. */
const isTextEntry = (event: Event): boolean =>
  event
    .composedPath()
    .some(
      (node) =>
        node instanceof HTMLElement &&
        (node.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName)),
    )

/**
 * Focuses the search field from anywhere on the page when the reader presses `hint`, with no
 * modifier (Shift stays allowed: it is how a layout types `/`) and never while text is typed or an
 * IME composes. Only the field the reader sees acts; the other copy of the field is hidden.
 */
export function useSearchHint(
  hint: KeyChar | undefined,
  box: RefObject<HTMLDivElement | null>,
): void {
  useEffect(() => {
    if (hint === undefined) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== hint || event.ctrlKey || event.metaKey || event.altKey) return
      if (confirmsComposition({ key: event.key, keyCode: event.keyCode, nativeEvent: event }))
        return
      if (isTextEntry(event)) return
      const field = shownField()
      if (field === undefined || box.current?.querySelector('input') !== field) return
      event.preventDefault()
      field.focus()
    }
    // key-listener: a printable key is the search field's own shortcut, not a command: it focuses the field
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [hint, box])
}
