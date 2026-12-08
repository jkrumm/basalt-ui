import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import type { Tone } from '../core/ports'
import { page } from '../core/messages/page'
import { useMessages } from '../core/messages/use-messages'
import { Alert } from '../ui/alert'

export type CalloutProps = {
  /** Semantic tone, the values of `Alert`: drives the tint, the glyph and the announcement. Default `'info'`. */
  tone?: Tone
  title?: string
  /**
   * Folds the body under the title, starting open or closed. A closed body stays in the page, so
   * find in page reaches it. Without a title the tone's word is the line that stays.
   */
  fold?: 'open' | 'closed'
  /** Layout only (`my-6`). */
  className?: string
  children: ReactNode
}

/**
 * A tinted note inside an article, keyed to a semantic tone. A thin mapping onto `Alert`: `tone`
 * is the alert's tone, `title` is its title. Without a title the tone is named in a screen-reader
 * word instead (`neutral` and `accent` are plain notes and take none). The 2.x `icon` prop is gone;
 * the glyph follows the tone. `fold` makes it a native disclosure: the title is its `summary`,
 * which the keyboard opens with no script, so it also works in static output. A folded callout
 * without a title shows the tone's word there ("Info" for `neutral` and `accent`).
 *
 * @useWhen an article or reply carries a note, tip, warning or error beside its prose
 * @neverWhen the message is about the state of the page or a form (use Alert directly)
 * @instead Alert
 *
 * @example
 * <Callout tone="warn" title="Heads up">
 *   <p>This endpoint is rate-limited to 60 requests/minute.</p>
 * </Callout>
 */
export function Callout({ tone, title, fold, className, children }: CalloutProps): ReactElement {
  const t = useMessages(page)
  const resolved = tone ?? 'info'
  const kindWord = {
    info: t('page.kindInfo'),
    good: t('page.kindGood'),
    warn: t('page.kindWarn'),
    bad: t('page.kindBad'),
    accent: undefined,
    neutral: undefined,
  }[resolved]
  const rootClass = cn('in-[.basalt-prose]:mt-(--basalt-rhythm-2)', className)
  if (fold !== undefined) {
    return (
      <Alert tone={resolved} className={rootClass}>
        <details className="group/fold" open={fold === 'open'}>
          <summary className="focus-ring relative -mx-1 flex w-fit list-none items-start gap-1.5 rounded-ctrl px-1 font-medium text-foreground after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-6 after:-translate-y-1/2 pointer-coarse:after:min-h-11 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{title ?? kindWord ?? t('page.kindInfo')}</span>
            <svg
              viewBox="0 0 16 16"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-fast ease-standard group-open/fold:rotate-90 motion-reduce:transition-none rtl:-scale-x-100"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 4l4 4-4 4" />
            </svg>
          </summary>
          <div className="relative mt-0.5 [&>:first-child]:mt-0">{children}</div>
        </details>
      </Alert>
    )
  }
  return (
    <Alert tone={resolved} {...(title !== undefined && { title })} className={rootClass}>
      {title === undefined && kindWord !== undefined && (
        <span className="sr-only" data-callout-kind-word="">
          {kindWord}
        </span>
      )}
      {children}
    </Alert>
  )
}
