import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { cards } from '../core/messages/cards'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import type { Verdict } from '../core/ports'

/** The stale line a stat card or cell prints: still updating, or a refetch that failed. */
export function useStaleText(refreshFailed: boolean): string {
  const t = useMessages(cards, common)
  return refreshFailed ? t('common.refreshFailed') : t('common.updating')
}

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

const DOT: Record<Verdict['tone'], string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
  accent: 'bg-brand',
  neutral: 'bg-muted-foreground',
}

/** Scripts that break between any two characters: a run of them never moves to the next line as one. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u

/**
 * The text with each word in a box of its own, so a line breaks between words first: a word is
 * hyphenated, or broken inside, only when it does not fit on a line by itself. `hyphens: auto`
 * alone splits a word wherever that fills the line better. The spaces stay plain text.
 */
export function wholeWords(text: string): ReactNode {
  const tokens = text.split(/([ \t\n\r]+)/)
  if (tokens.length === 1) return text
  return tokens.map((token, i) =>
    i % 2 === 1 || token === '' || UNSPACED.test(token) ? (
      token
    ) : (
      // oxlint-disable-next-line react/no-array-index-key -- the words of one string, never reordered
      <span key={i} className="inline-block max-w-full">
        {token}
      </span>
    ),
  )
}

/** The verdict home: a dot and a word. The dot is never the only carrier. */
export function StatusMark({
  status,
  className,
  words = false,
}: {
  status: Verdict & { labelHidden?: boolean | undefined }
  className?: string
  /** The label wraps between words first, see {@link wholeWords}. */
  words?: boolean
}): ReactElement {
  return (
    <span
      data-slot="stat-status"
      data-tone={status.tone}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground',
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', DOT[status.tone])} />
      {status.labelHidden === true ? (
        <span className="sr-only">{status.label}</span>
      ) : words ? (
        <span className="min-w-0">{wholeWords(status.label)}</span>
      ) : (
        status.label
      )}
    </span>
  )
}

/**
 * The loading anatomy, in the rows the ready card draws: a figure and its pill, `sub` sub lines, and a
 * plot over its label row. Every row has the ready row's height, so the card never moves.
 */
export function StatSkeleton({
  sub,
  chart,
  wrapped,
}: {
  sub: number
  chart: boolean
  /** Set for a one-line sub: the card's classes for its figure row and second line. Its bar joins that row. */
  wrapped: { row: string; second: string; lineBreak: string } | null
}): ReactElement {
  return (
    <div data-slot="stat-skeleton" aria-hidden="true" className="flex h-full flex-col">
      <div className={cn('flex min-h-9 shrink-0 flex-wrap items-center gap-2', wrapped?.row)}>
        <div className={cn(BAR, 'h-7 w-24')} />
        <div className={cn(BAR, 'h-6 w-14 rounded-full', wrapped?.second)} />
        {wrapped !== null && (
          <>
            <div className={wrapped.lineBreak} />
            <div
              className={cn(BAR, 'h-3 max-w-40 flex-1 basis-0 @max-narrow:hidden', wrapped.second)}
            />
          </>
        )}
      </div>
      {Array.from({ length: wrapped === null ? sub : 0 }, (_, line) => (
        <div key={line} className="flex h-5 shrink-0 items-center @max-narrow:hidden">
          <div
            className={cn(BAR, 'h-3 max-w-full', line === sub - 1 && sub > 1 ? 'w-24' : 'w-40')}
          />
        </div>
      ))}
      {chart && (
        <div className="mt-2 flex h-(--chart-h) shrink-0 flex-col gap-1">
          <div className={cn(BAR, 'flex-1')} />
          <div className="flex h-3 shrink-0 justify-between">
            <div className={cn(BAR, 'w-10')} />
            <div className={cn(BAR, 'w-10')} />
            <div className={cn(BAR, 'w-10')} />
          </div>
        </div>
      )}
    </div>
  )
}
