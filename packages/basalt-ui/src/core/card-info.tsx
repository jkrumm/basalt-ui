import { useId } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from './cn'

/** The CSS-ident-safe form of a `useId` value, for the popover's anchor name. */
const identOf = (id: string): string => id.replace(/[^\w-]/g, '')

export type CardInfoProps = Omit<ComponentProps<'button'>, 'className' | 'children' | 'type'> & {
  /** Layout only. */
  className?: string
  /** Names the glyph button for assistive tech (`About Shipped`). */
  label: string
  /** The definition: one sentence on what the card measures. */
  children: ReactNode
}

/**
 * The definition glyph: a button that opens a native popover (`popover` + `popovertarget`), so the
 * browser owns Escape, light dismiss and focus return, and no overlay library enters the closure.
 * Click opens it, never hover. One part for every frame head, `./charts` included.
 *
 * @example
 * <CardInfo label="About Shipped">Merged pull requests in the range.</CardInfo>
 */
export function CardInfo({ label, children, className, ...props }: CardInfoProps): ReactElement {
  const id = useId()
  const anchor = `--card-info-${identOf(id)}`
  return (
    <>
      <button
        type="button"
        aria-label={label}
        {...props}
        data-slot="card-info"
        popoverTarget={id}
        style={{ anchorName: anchor }}
        className={cn(
          'relative z-10 inline-flex border-0 bg-transparent p-0 size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-ring after:absolute after:inset-0 pointer-coarse:after:-inset-2.5',
          className,
        )}
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 7.25v3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="5" r="0.9" fill="currentColor" />
        </svg>
      </button>
      <div
        id={id}
        popover="auto"
        tabIndex={-1}
        style={{ positionAnchor: anchor }}
        className="w-max max-w-[min(20rem,calc(100vw-2rem))] rounded-inset border-0 outline-none bg-popover p-3 text-xs text-foreground shadow-overlay supports-[position-area:bottom]:m-2 supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,flip-block]"
      >
        {children}
      </div>
    </>
  )
}
