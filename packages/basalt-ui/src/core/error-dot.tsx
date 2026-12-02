import type { ReactElement } from 'react'

/**
 * The small bad-ink dot a frame's error arm leads its title with; the title carries the meaning. The card seed
 * (`ui/card.tsx`) draws the same span itself, since an ejected seed imports only published modules.
 */
export function ErrorDot(): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-slot="error-dot"
      className="size-1.5 shrink-0 rounded-full bg-bad"
    />
  )
}
