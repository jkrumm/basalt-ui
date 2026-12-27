import type { ReactElement } from 'react'

export type MarkedProps = {
  text: string
  /** The words to mark, as typed: split on spaces, matched without case. */
  query: string
}

/**
 * A text with the words of a query marked: what `CommandPalette mark` draws in a row, for the same
 * words in the app's preview. An empty query draws the text alone.
 *
 * @useWhen a text shown beside a search should mark the searched words, such as a palette preview
 * @neverWhen the text already carries its own marks from a search index (`SiteSearch` draws those)
 * @instead CommandPalette
 *
 * @example
 * <CommandPalette commands={COMMANDS} mark preview={(row, query) => <Marked text={passageOf(row.id)} query={query} />} />
 */
export function Marked({ text, query }: MarkedProps): ReactElement {
  const words = query
    .split(/\s+/)
    .filter((word) => word !== '')
    // Longest first, so a word is not cut by a shorter one it starts with.
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (words.length === 0) return <>{text}</>
  // The capture keeps the matches: they are the odd parts.
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'giu'))
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className="bg-transparent font-semibold text-brand">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}
