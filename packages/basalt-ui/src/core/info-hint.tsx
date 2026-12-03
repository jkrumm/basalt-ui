import { useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent, ReactElement, ReactNode } from 'react'
import { cn } from './cn'
import { AppLink } from './link'
import { base } from './messages/base'
import { useMessages } from './messages/use-messages'
import type { InfoEntry } from './phase'

/** The pointer rests this long on the glyph before the panel opens, and may be gone this long before it closes. */
const HOVER_MS = 150

/** The CSS-ident-safe form of a `useId` value, for the popover's anchor name. */
const identOf = (id: string): string => id.replace(/[^\w-]/g, '')

const isOpen = (panel: HTMLElement): boolean => panel.matches(':popover-open')

/** Another overlay of the browser's own (a card menu) is open: a passing pointer must not close it. */
const holdsAnotherPopover = (glyph: HTMLElement): boolean =>
  [...document.querySelectorAll('[popover="auto"]:popover-open')].some(
    (other) => !other.hasAttribute('data-info-panel') && !other.contains(glyph),
  )

/** The definition: one block per entry. Spans only, as the glyph's panel sits where a paragraph may. */
export function InfoText({ info }: { info: string | readonly InfoEntry[] }): ReactNode {
  if (typeof info === 'string') return info
  return info.map((entry, i) => (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <p> cannot sit in the glyph's span panel
    <span key={i} role="paragraph" data-slot="info-paragraph" className="block not-first:mt-1.5">
      {typeof entry === 'string' ? (
        entry
      ) : (
        <>
          {entry.text}{' '}
          <AppLink
            href={entry.href}
            data-slot="info-link"
            className="font-medium text-foreground underline underline-offset-2 focus-ring"
          >
            {entry.label}
          </AppLink>
        </>
      )}
    </span>
  ))
}

export type InfoGlyphProps = {
  /** The panel's title and the glyph's name (`What <title> means`). */
  title: string
  children: ReactNode
  /** Layout only. */
  className?: string
}

/**
 * The one definition glyph, behind `InfoHint` and every frame head. A native popover, so the browser
 * owns the top layer and light dismiss, no overlay library enters `./charts`, and a press opens it on
 * a page with no script. Script adds the two other ways in: a pointer resting on it, and keyboard
 * focus. Either one is a peek that leaves with the pointer or the focus; a press keeps it open.
 * Spans only, so it is valid inside a paragraph. The panel's title is drawn from its `data-title`
 * (a CSS `content`) and named by `aria-label`, so the title is never a second text node beside
 * the card's heading or the column header the glyph sits in.
 */
export function InfoGlyph({ title, children, className }: InfoGlyphProps): ReactElement {
  const t = useMessages(base)
  const id = useId()
  const anchor = `--info-hint-${identOf(id)}`
  const glyph = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLSpanElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** True while the panel is open only because of the pointer or the focus. */
  const peek = useRef(false)
  const [open, setOpen] = useState(false)

  useEffect(() => () => clearTimeout(timer.current), [])

  // While the panel is open, Escape is its alone, wherever the focus is (a hover moves none): caught
  // on the way down, it never reaches a dialog around the glyph, a peek or a pinned chart focus.
  useEffect(() => {
    if (!open) return undefined
    const escape = (event: KeyboardEvent): void => {
      const el = panel.current
      if (event.key !== 'Escape' || el === null || !isOpen(el)) return
      event.preventDefault()
      event.stopPropagation()
      el.hidePopover()
    }
    // key-listener: the open panel's own dismissal, not a command
    document.addEventListener('keydown', escape, true)
    return () => document.removeEventListener('keydown', escape, true)
  }, [open])

  const show = (): void => {
    const el = panel.current
    if (el === null || isOpen(el)) return
    peek.current = true
    el.showPopover()
  }
  const hide = (): void => {
    const el = panel.current
    if (el !== null && isOpen(el)) el.hidePopover()
  }
  const enter = (event: PointerEvent): void => {
    // A touch has no hover: its press is the whole gesture.
    if (event.pointerType === 'touch') return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (glyph.current !== null && !holdsAnotherPopover(glyph.current)) show()
    }, HOVER_MS)
  }
  const leave = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (peek.current && glyph.current?.matches(':focus-visible') !== true) hide()
    }, HOVER_MS)
  }
  const blur = (next: EventTarget | null): void => {
    if (next === glyph.current || panel.current?.contains(next as Node | null) === true) return
    clearTimeout(timer.current)
    hide()
  }

  return (
    <>
      <button
        ref={glyph}
        type="button"
        aria-label={t('base.infoHint.label', title)}
        data-slot="info-hint"
        data-popup-open={open ? '' : undefined}
        popoverTarget={id}
        style={{ anchorName: anchor }}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onFocus={(event) => {
          // Keyboard focus only: a press focuses too, and the press itself opens.
          if (event.currentTarget.matches(':focus-visible')) show()
        }}
        onBlur={(event) => blur(event.relatedTarget)}
        onClick={(event) => {
          clearTimeout(timer.current)
          // A press on a peek keeps the panel: without this the browser's toggle would close it.
          if (peek.current && panel.current !== null && isOpen(panel.current))
            event.preventDefault()
          peek.current = false
        }}
        className={cn(
          'relative inline-flex size-6 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground focus-ring data-popup-open:text-foreground after:absolute after:inset-0 pointer-coarse:after:-inset-2.5',
          className,
        )}
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 7.25v3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="5" r="0.9" fill="currentColor" />
        </svg>
      </button>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the panel holds its own hover and blur; its glyph is the interactive control */}
      <span
        ref={panel}
        id={id}
        popover="auto"
        // A group, never a dialog: the panel is always in the document, and a mounted `role="dialog"` reads as an open overlay (a pinned chart focus would keep Escape).
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <fieldset> is flow content and cannot sit in a paragraph, which a hint does
        role="group"
        aria-label={t('base.infoHint.label', title)}
        data-title={title}
        aria-describedby={`${id}-text`}
        data-info-panel=""
        tabIndex={-1}
        style={{ positionAnchor: anchor }}
        onPointerEnter={() => clearTimeout(timer.current)}
        onPointerLeave={leave}
        onBlur={(event) => blur(event.relatedTarget)}
        onToggle={(event) => {
          const opened = event.newState === 'open'
          if (!opened) peek.current = false
          setOpen(opened)
        }}
        // No display class: it would beat the browser's rule that hides a closed popover.
        className="w-max max-w-[min(20rem,calc(100vw-2rem))] rounded-ctrl border border-border bg-popover p-3 text-start text-sm font-normal tracking-normal whitespace-normal normal-case text-foreground shadow-overlay outline-none transition-opacity duration-fast ease-enter starting:open:opacity-0 motion-reduce:transition-none supports-[position-area:bottom]:m-2 supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline,bottom,top] before:mb-1 before:block before:text-sm before:font-semibold before:text-foreground before:content-[attr(data-title)]"
      >
        <span id={`${id}-text`} className="block text-sm text-muted-foreground">
          {children}
        </span>
      </span>
    </>
  )
}
