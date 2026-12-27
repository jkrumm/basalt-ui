/**
 * Grows a field to hold its placeholder. The parent is a flex column as wide as its content: an empty
 * line measures the words, and the field takes the parent's width without adding its own intrinsic
 * one. The words are generated content, so no second text node reaches a reader or a query.
 */
import type { ReactElement, ReactNode } from 'react'
import { cn } from './cn'

export function FitWords({
  words,
  size,
  pad,
  children,
}: {
  words: string
  size: 'sm' | 'md'
  /** The room the field's own padding, icon and end slot take beside the words. */
  pad: string
  children: ReactNode
}): ReactElement {
  return (
    <>
      <span
        aria-hidden="true"
        data-words={words}
        className={cn(
          'invisible block h-0 overflow-hidden whitespace-pre before:content-[attr(data-words)]',
          size === 'sm' ? 'text-xs' : 'text-sm',
          pad,
        )}
      />
      <div className="w-0 min-w-full">{children}</div>
    </>
  )
}
