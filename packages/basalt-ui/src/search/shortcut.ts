/**
 * What the search island and the static trigger of `SiteSearch.astro` share before anything is loaded.
 * No React: the trigger's script imports this on every page that carries it.
 */

/** A target the reader types into, where `/` is a character and not a shortcut. */
const isTextField = (target: EventTarget | undefined): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input,textarea,select'))

/** Cmd or Ctrl K, or `/` outside a text field, unless something else has taken the key. */
export function isSearchShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.altKey) return false
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'k')
    return true
  return (
    event.key === '/' && !event.metaKey && !event.ctrlKey && !isTextField(event.composedPath()[0])
  )
}

export const isApple = (): boolean => /mac|iphone|ipad/i.test(navigator.userAgent)

/**
 * The trigger the reader sees: `preferred`, or else the first other copy that draws. A header draws its
 * actions twice, and the copy that answered may sit in a hidden container, which takes no focus.
 */
export function shownTrigger(
  preferred?: HTMLElement | null,
  selector = '[data-slot="site-search"]',
): HTMLElement | undefined {
  const copies = document.querySelectorAll<HTMLElement>(selector)
  return [preferred, ...copies].find(
    (copy): copy is HTMLElement =>
      copy instanceof HTMLElement && (copy.checkVisibility?.() ?? true),
  )
}
