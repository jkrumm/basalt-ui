import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { Slot } from './types'

export type SiteHighlightProps = {
  /** The word, or a phrase of a few words, on the brand fill. */
  children: Slot
  className?: string
}

/**
 * One headline word of a selling page on the brand fill, with no lint waiver. The word takes the fill's own ink, with at least 4.5:1 contrast in both color schemes and any accent. In a `SiteBand` of tone `brand` the colors swap. It wraps inline with the title and prints as plain text. Use one per page.
 *
 * @useWhen a headline of a landing or product page stresses one word, as in a hero's title
 * @neverWhen the page is an article or a docs entry, or the words are running text (stress those with `<strong>`)
 * @instead SiteHero
 *
 * @example
 * <SiteHero title={<>Plan a sprint in <SiteHighlight>one</SiteHighlight> call</>} />
 */
export function SiteHighlight({ children, className }: SiteHighlightProps): ReactElement {
  return (
    <span
      data-slot="site-highlight"
      className={cn(
        'rounded-chip bg-brand-fill box-decoration-clone px-[0.15em] text-on-brand print:bg-transparent print:text-inherit',
        className,
      )}
    >
      {children}
    </span>
  )
}
