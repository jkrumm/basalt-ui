/**
 * What the island and `SiteSearch.astro` both draw: the button and the open palette. The island is
 * `site-search.tsx`; a static page draws the button as HTML and imports the palette at the first use.
 */
import type { ComponentProps, KeyboardEvent, MouseEvent, ReactElement } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '../core/cn'
import { Glyph } from '../static/glyphs'
import type { SiteSearchHit, SiteSearchPagefind, SiteSearchProps } from './site-search'

const DEBOUNCE_MS = 120
const LIMIT = 8

/** Pagefind escapes `<` and `>` in an excerpt and nothing else. */
const unescapeExcerpt = (text: string): string =>
  text.replaceAll('&lt;', '<').replaceAll('&gt;', '>')

/** The excerpt as text nodes and `<mark>` elements: the index's words never reach `innerHTML`. */
function Excerpt({ text }: { text: string }): ReactElement {
  return (
    <span className="line-clamp-2 text-xs text-muted-foreground">
      {text.split(/(<mark>[\s\S]*?<\/mark>)/).map((part, index) =>
        part.startsWith('<mark>') ? (
          // oxlint-disable-next-line react/no-array-index-key -- the parts of one string
          <mark key={index} className="bg-transparent font-medium text-brand">
            {unescapeExcerpt(part.slice('<mark>'.length, -'</mark>'.length))}
          </mark>
        ) : (
          unescapeExcerpt(part)
        ),
      )}
    </span>
  )
}

function SearchGlyph(): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM10.5 10.5 13.5 13.5" />
    </svg>
  )
}

const KBD =
  'inline-flex h-5 items-center justify-center rounded-chip border border-border bg-inset px-1 font-sans text-micro font-medium whitespace-nowrap text-muted-foreground'

type PaletteProps = Omit<SiteSearchProps, 'load' | 'pagefindUrl' | 'className'> & {
  reach: () => Promise<SiteSearchPagefind>
  onClose: () => void
}

/** The open dialog: its term, type and results start empty on every opening. */
export function Palette({
  reach,
  onClose,
  label,
  placeholder,
  closeLabel,
  allLabel,
  typeLabels,
  emptyLabel,
  resultsLabel,
  loadingLabel,
  errorLabel,
}: PaletteProps): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const [term, setTerm] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  /** The answer to one term and type; `hits: null` is a failed one. */
  const [answer, setAnswer] = useState<{ key: string; hits: readonly SiteSearchHit[] | null }>()
  const query = term.trim()
  const key = JSON.stringify([type, query])

  useEffect(() => {
    dialog.current?.showModal()
    input.current?.focus()
  }, [])

  useEffect(() => {
    let stale = false
    const give = (hits: readonly SiteSearchHit[] | null): void => {
      if (stale) return
      setAnswer({ key, hits })
      setActive(0)
    }
    const run = async (): Promise<void> => {
      try {
        const pagefind = await reach()
        if (stale || query === '') return
        const found = await pagefind.search(
          query,
          type === null ? undefined : { filters: { type: [type] } },
        )
        give(await Promise.all(found.results.slice(0, LIMIT).map((result) => result.data())))
      } catch {
        give(null)
      }
    }
    const timer = setTimeout(() => void run(), query === '' ? 0 : DEBOUNCE_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [key, query, type, reach])

  const failed = answer?.key === key && answer.hits === null
  // The last results stay while the next ones are on their way.
  const hits = query === '' || failed ? [] : (answer?.hits ?? [])
  const pending = query !== '' && answer?.key !== key
  const current = Math.min(active, hits.length - 1)
  const activeId = current < 0 ? undefined : `${listId}-${current}`

  let status = ''
  if (failed) status = errorLabel
  else if (query !== '' && hits.length === 0) status = pending ? loadingLabel : emptyLabel

  useEffect(() => {
    if (activeId !== undefined)
      document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  const onKeyDown = (event: KeyboardEvent): void => {
    // Safari ends the composition before the Enter that confirms it: the key code still says so.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Escape') {
      event.preventDefault()
      dialog.current?.close()
      return
    }
    if (event.target !== input.current) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      if (hits.length > 0) setActive((current + step + hits.length) % hits.length)
    } else if (event.key === 'Enter' && activeId !== undefined) {
      event.preventDefault()
      const link = document.getElementById(activeId)
      // `click()` carries no modifier keys, so a new tab is opened here.
      if (event.metaKey || event.ctrlKey) window.open(hits[current]?.url, '_blank', 'noopener')
      else link?.click()
    }
  }

  /** A followed link closes the palette; one opened in a new tab leaves it. */
  const onFollow = (event: MouseEvent): void => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) dialog.current?.close()
  }

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the backdrop click; Escape is the key
    <dialog
      ref={dialog}
      data-slot="site-search-dialog"
      aria-label={label}
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        // Only the backdrop has the dialog itself as its target.
        if (event.target === event.currentTarget) dialog.current?.close()
      }}
      className="mx-auto mt-[10dvh] mb-auto max-h-[min(34rem,80dvh)] w-[min(36rem,calc(100vw-2rem))] max-w-none overflow-hidden rounded-card border border-border bg-popover p-0 text-foreground shadow-overlay backdrop:bg-scrim open:flex open:flex-col"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3">
        <SearchGlyph />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={hits.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder={placeholder}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          aria-label={closeLabel}
          onClick={() => dialog.current?.close()}
          className="focus-ring inline-flex size-7 shrink-0 items-center justify-center rounded-ctrl text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:size-11"
        >
          <Glyph name="close" />
        </button>
      </div>
      <div className="flex shrink-0 flex-wrap gap-1 border-b border-border px-3 py-2">
        {[[null, allLabel] as const, ...Object.entries(typeLabels)].map(([value, text]) => (
          <button
            key={value ?? ''}
            type="button"
            aria-pressed={type === value}
            onClick={() => setType(value)}
            className="focus-ring rounded-ctrl px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground aria-pressed:bg-selected aria-pressed:text-foreground pointer-coarse:min-h-11"
          >
            {text}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul
          id={listId}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role -- the combobox pattern: a datalist cannot hold links with excerpts
          role="listbox"
          aria-label={resultsLabel}
          className={cn('flex flex-col gap-0.5 p-2', hits.length === 0 && 'hidden')}
        >
          {hits.map((hit, index) => {
            const kind = hit.filters?.['type']?.[0]
            return (
              <li key={hit.url} role="presentation">
                <a
                  id={`${listId}-${index}`}
                  href={hit.url}
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the combobox pattern: each option is the link it follows
                  role="option"
                  aria-selected={index === current}
                  tabIndex={-1}
                  onPointerMove={() => setActive(index)}
                  onClick={onFollow}
                  className="flex min-h-11 flex-col justify-center gap-0.5 rounded-inset px-2.5 py-2 text-foreground no-underline aria-selected:bg-accent"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium">
                      {hit.meta.title ?? hit.url}
                    </span>
                    {kind !== undefined && (
                      <span className="shrink-0 rounded-chip bg-inset px-1.5 text-micro font-medium text-muted-foreground">
                        {typeLabels[kind] ?? kind}
                      </span>
                    )}
                  </span>
                  <Excerpt text={hit.excerpt} />
                </a>
              </li>
            )
          })}
        </ul>
        <output className={cn('block px-4 text-sm text-muted-foreground', status !== '' && 'py-6')}>
          {status}
        </output>
      </div>
    </dialog>
  )
}

/**
 * The button alone, with no state: the island and the static HTML of `SiteSearch.astro` draw the same
 * one.
 */
export function SiteSearchTrigger({
  label,
  apple = false,
  className,
  ...button
}: ComponentProps<'button'> & { label: string; apple?: boolean }): ReactElement {
  return (
    <button
      type="button"
      data-slot="site-search"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        'focus-ring inline-flex min-h-9 items-center gap-2 rounded-ctrl border border-border bg-field px-2.5 text-sm text-muted-foreground hover:text-foreground pointer-coarse:min-h-11',
        className,
      )}
      {...button}
    >
      <SearchGlyph />
      <span>{label}</span>
      {/* As wide for either platform, so hydration moves nothing. */}
      <kbd aria-hidden="true" className={cn(KBD, 'min-w-12 pointer-coarse:hidden')}>
        {apple ? '⌘ K' : 'Ctrl K'}
      </kbd>
    </button>
  )
}
