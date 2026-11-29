/**
 * The glyphs of the `Open as` menu: the screen as a frame, and filled where the panel sits.
 */
import type { ReactElement } from 'react'
import type { Presentation } from './core/panel-store'

/** The panel's place inside the frame, per presentation; `sheet` is the phone's tall bottom sheet. */
const PLACE: Record<Presentation | 'sheet', string> = {
  peek: 'M9.5 3.5h4v9h-4z',
  window: 'M5.5 6h5v4h-5z',
  page: 'M2.5 3.5h11v9h-11z',
  drawer: 'M2.5 9h11v3.5h-11z',
  corner: 'M8.5 8h5v4.5h-5z',
  sheet: 'M2.5 6.5h11v6h-11z',
}

export function PresentGlyph({ of }: { of: Presentation | 'sheet' }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-icon shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
      data-glyph={of}
    >
      <path d="M2.5 3.5h11v9h-11z" />
      <path d={PLACE[of]} fill="currentColor" />
    </svg>
  )
}
