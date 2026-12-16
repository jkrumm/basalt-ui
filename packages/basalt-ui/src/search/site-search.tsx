import type { ReactElement } from 'react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { isApple, isSearchShortcut, shownTrigger } from './shortcut'
import { Palette, SiteSearchTrigger } from './site-search-frame'

/** One result as Pagefind's `data()` gives it. */
export type SiteSearchHit = {
  url: string
  /** The words around the match, with the match in `<mark>`. */
  excerpt: string
  meta: { title?: string }
  filters?: Readonly<Record<string, readonly string[]>>
}

/** What `SiteSearch` calls of the Pagefind JS API (`pagefind.js`, written by `basaltSearch()`). */
export type SiteSearchPagefind = {
  init?: () => unknown
  search: (
    term: string,
    options?: { filters: { type: string[] } },
  ) => Promise<{ results: readonly { data: () => Promise<SiteSearchHit> }[] }>
}

export type SiteSearchProps = {
  /** The trigger's word, and the accessible name of the dialog and its field ("Search"). */
  label: string
  /** The field's placeholder ("Search docs and articles"). */
  placeholder: string
  /** The close button's accessible name ("Close search"). */
  closeLabel: string
  /** The filter button that searches every type ("All"). */
  allLabel: string
  /**
   * The other filter buttons in order, keyed by the value of the index's `type` filter:
   * `{ docs: 'Docs', guide: 'Guides', article: 'Articles' }` for the `basaltSearch()` default.
   */
  typeLabels: Readonly<Record<string, string>>
  /** Shown when a search finds nothing. */
  emptyLabel: string
  /** The result list's accessible name ("Results"). */
  resultsLabel: string
  /** Shown while the first results are on their way. */
  loadingLabel: string
  /** Shown when the index cannot be loaded or read. */
  errorLabel: string
  /** Where `basaltSearch()` wrote Pagefind's script. Default `/pagefind/pagefind.js`. */
  pagefindUrl?: string
  /** Replaces the import of `pagefindUrl`: a test passes its own index. */
  load?: () => Promise<SiteSearchPagefind>
  className?: string
}

const subscribe = (): (() => void) => () => undefined

/** The index, loaded once; a failed load is forgotten, so the next reach tries again. */
export function pagefindReach(
  pagefindUrl = '/pagefind/pagefind.js',
  load?: () => Promise<SiteSearchPagefind>,
): () => Promise<SiteSearchPagefind> {
  let index: Promise<SiteSearchPagefind> | undefined
  return () => {
    index ??= (async () => {
      try {
        const pagefind = await (load === undefined
          ? (import(/* @vite-ignore */ pagefindUrl) as Promise<SiteSearchPagefind>)
          : load())
        await pagefind.init?.()
        return pagefind
      } catch (cause) {
        index = undefined
        throw cause
      }
    })()
    return index
  }
}

/**
 * The search of a content site: a button and a palette over the Pagefind index that `basaltSearch()`
 * writes. The button, Cmd or Ctrl K, or `/` outside a text field opens a native modal dialog with a
 * field, one filter button per page type and up to eight results; the arrows move, Enter follows,
 * Escape closes. Pagefind's script is imported when the reader reaches for the button (pointer or
 * focus) or presses a shortcut, never on page load. An Astro page uses `basalt-ui/astro/SiteSearch.astro`,
 * which ships no island; this component there needs a `client:*` directive. Every word
 * is a prop. Two copies on a page (a header draws its actions in the bar and in the phone menu) share
 * the shortcut: one dialog opens.
 *
 * @useWhen a content site indexed by `basaltSearch()` needs search in its header
 * @neverWhen the page lives inside `AppShell` (the shell's command palette searches the app)
 * @instead defineCommands
 *
 * @example
 * <SiteSearch
 *   client:idle
 *   label="Search"
 *   placeholder="Search docs, guides and articles"
 *   closeLabel="Close search"
 *   allLabel="All"
 *   typeLabels={{ docs: 'Docs', guide: 'Guides', article: 'Articles' }}
 *   emptyLabel="No page matches."
 *   resultsLabel="Results"
 *   loadingLabel="Searching"
 *   errorLabel="Search could not load."
 * />
 */
export function SiteSearch({
  pagefindUrl,
  load,
  className,
  ...words
}: SiteSearchProps): ReactElement {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const apple = useSyncExternalStore(subscribe, isApple, () => false)
  const reach = useMemo(() => pagefindReach(pagefindUrl, load), [load, pagefindUrl])

  // On intent the load is only started; the open palette is what reports a failure.
  const warm = (): void => {
    reach().catch(() => undefined)
  }

  useEffect(() => {
    const onShortcut = (event: globalThis.KeyboardEvent): void => {
      if (!isSearchShortcut(event)) return
      event.preventDefault()
      setOpen(true)
    }
    // key-listener: the site profile has no shell and no `defineCommands`; the island's own shortcut.
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  return (
    <>
      <SiteSearchTrigger
        ref={trigger}
        label={words.label}
        apple={apple}
        className={className}
        onPointerEnter={warm}
        onFocus={warm}
        onClick={() => setOpen(true)}
      />
      {open &&
        // In the body: a trigger inside a hidden container still opens a dialog that draws.
        createPortal(
          <Palette
            {...words}
            reach={reach}
            onClose={() => {
              setOpen(false)
              shownTrigger(trigger.current)?.focus()
            }}
          />,
          document.body,
        )}
    </>
  )
}
