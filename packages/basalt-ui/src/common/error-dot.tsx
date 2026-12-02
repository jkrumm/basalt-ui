import type { ReactElement } from 'react'

/** The small bad-ink dot every frame's error arm leads its title with; the title carries the meaning. */
export function ErrorDot(): ReactElement {
  return (
    <span
      aria-hidden="true"
      data-slot="error-dot"
      className="size-1.5 shrink-0 rounded-full bg-bad"
    />
  )
}
