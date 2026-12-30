/**
 * The `Page area` the focus is in. With nothing focused (right after a navigation) it is the area
 * of the page on screen, so an area command is not dead until the first click.
 */
export function currentArea(): string | undefined {
  const active = document.activeElement
  if (active !== null && active !== document.body) {
    return active.closest('[data-area]')?.getAttribute('data-area') ?? undefined
  }
  const page = document.querySelector('[data-slot="shell-main"] [data-slot="page"][data-area]')
  return page?.getAttribute('data-area') ?? undefined
}

/** Whether a `Page` of this area is drawn. */
export function pageOnScreen(area: string): boolean {
  return [...document.querySelectorAll('[data-slot="page"][data-area]')].some(
    (page) => page.getAttribute('data-area') === area && page.closest('[hidden]') === null,
  )
}

/**
 * Whether the lists show an item with focus in `focused`: a global one, one of that area, or one
 * that reaches the page (`reach: 'page'`) while its page is drawn.
 */
export function listedFrom(
  item: { readonly area?: string | undefined; readonly reach?: 'focus' | 'page' | undefined },
  focused: string | undefined,
): boolean {
  if (item.area === undefined || item.area === focused) return true
  return item.reach === 'page' && pageOnScreen(item.area)
}
