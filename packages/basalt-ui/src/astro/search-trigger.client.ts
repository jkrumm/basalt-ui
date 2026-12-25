/**
 * The script of `SiteSearch.astro`: the click and the shortcuts of its static button. React and the
 * palette are imported at the first of them, so a page the reader does not search ships neither.
 */
import { isApple, isSearchShortcut, shownTrigger } from '../search/shortcut'
import type { OpenSiteSearchProps } from '../search/open'

const TRIGGER = '[data-basalt-search]'
let open = false

async function show(trigger: HTMLElement): Promise<void> {
  if (open) return
  open = true
  try {
    const { openSiteSearch } = await import('../search/open')
    const props = JSON.parse(trigger.dataset['basaltSearch'] ?? '') as OpenSiteSearchProps
    openSiteSearch(props, () => {
      open = false
      shownTrigger(trigger)?.focus()
    })
  } catch (cause) {
    // A chunk that did not arrive: the error dialog holds `open` until it closes, then the next click tries again.
    // oxlint-disable-next-line no-console -- the only trace of a chunk that did not arrive; a static page has no reporter
    console.error('basalt-ui: the search could not load', cause)
    showFailure(trigger)
  }
}

/** The trigger's error label in a native dialog: a click or Escape closes it, and the focus goes back to the trigger. */
function showFailure(trigger: HTMLElement): void {
  const { errorLabel = '' } = JSON.parse(
    trigger.dataset['basaltSearch'] ?? '{}',
  ) as Partial<OpenSiteSearchProps>
  const dialog = document.createElement('dialog')
  dialog.className =
    'rounded-card border border-border bg-popover p-4 text-foreground shadow-overlay backdrop:bg-scrim'
  dialog.textContent = errorLabel
  dialog.addEventListener('click', () => dialog.close())
  dialog.addEventListener('close', () => {
    open = false
    dialog.remove()
    shownTrigger(trigger)?.focus()
  })
  document.body.append(dialog)
  dialog.showModal()
}

/** The server cannot know the platform. Run again after a view transition swaps the body. */
const nameShortcut = (): void => {
  if (!isApple()) return
  for (const kbd of document.querySelectorAll(`${TRIGGER} kbd`)) kbd.textContent = '⌘ K'
}

/**
 * Called by the component's script. An explicit call, not an import for its effect: the package
 * declares only its stylesheets side-effectful, so a bundler drops a bare import.
 */
export function listenForSearch(): void {
  document.addEventListener('click', (event) => {
    const trigger =
      event.target instanceof Element ? event.target.closest<HTMLElement>(TRIGGER) : null
    if (trigger !== null) void show(trigger)
  })

  // key-listener: a static page has no React and no hotkey library; the search's own shortcuts
  window.addEventListener('keydown', (event) => {
    if (!isSearchShortcut(event)) return
    // Its own buttons only: an island on the same page draws one with no words to open with.
    const shown = shownTrigger(null, TRIGGER)
    // A header may hide every copy (a closed phone menu): the shortcut still opens the search.
    const trigger = shown ?? document.querySelector<HTMLElement>(TRIGGER)
    if (trigger === null) return
    event.preventDefault()
    void show(trigger)
  })

  nameShortcut()
  document.addEventListener('astro:page-load', nameShortcut)
  // A view transition takes an open palette away with no close event.
  document.addEventListener('astro:before-swap', () => {
    open = false
  })
}
