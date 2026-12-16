import type { ReactElement } from 'react'

/** The fold mark of a rail heading, drawn at rest: right while folded, down while open. */
export function FoldChevron({ open }: { open: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-3 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {open ? <path d="M6 9l6 6l6 -6" /> : <path d="M9 6l6 6l-6 6" />}
    </svg>
  )
}

/** The mark of a folded list that holds the current page; the caller says so in words beside it. */
export function ActiveCueDot({ slot }: { slot: string }): ReactElement {
  return (
    <span data-slot={slot} aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand" />
  )
}
