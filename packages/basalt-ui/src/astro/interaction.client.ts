/**
 * `client:interaction`: hydrate an island the first time a pointer moves over it, the keyboard focuses into it or a
 * finger touches it. A server-rendered picture stands in the HTML, and the island's code loads only for a visitor who
 * reaches for it. A button pressed while that code loads is pressed again once the island is awake, so the first press
 * is never lost. Astro inlines this file into each page that uses the directive, beside its island loader.
 */
type Hydrate = () => Promise<void> | void

const WAKE = ['pointerover', 'focusin', 'touchstart'] as const

const interaction = (
  load: () => Promise<Hydrate>,
  _options: unknown,
  element: HTMLElement,
): void => {
  let pressed: HTMLButtonElement | null = null
  const hold = (event: Event) => {
    if (event.target instanceof Element) pressed = event.target.closest('button') ?? pressed
  }
  const wake = async () => {
    for (const type of WAKE) element.removeEventListener(type, wake)
    element.addEventListener('click', hold)
    const hydrate = await load()
    await hydrate()
    element.removeEventListener('click', hold)
    if (pressed?.isConnected === true) pressed.click()
  }
  for (const type of WAKE) element.addEventListener(type, wake, { passive: true })
}

// oxlint-disable-next-line import/no-default-export -- Astro loads a client directive's entrypoint by its default export
export default interaction
