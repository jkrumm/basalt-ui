/** A row state's sign: what the rail's list draws before a title, and an app's own lists too. */
import type { ReactElement } from 'react'
import { shell } from '../../core/messages/shell'
import { useMessages } from '../../core/messages/use-messages'
import type { RailListRowState } from '../contract'

/** A row's seven signs: a shape, an ink and a name each, so neither shape nor color stands alone. */
export const STATE_SIGNS = {
  asks: {
    word: 'shell.signAsks',
    mark: <path className="fill-warn" d="M1.5 2h11v8H7l-3 2.5V10H1.5z" />,
  },
  stuck: { word: 'shell.signStuck', mark: <path className="fill-bad" d="M7 1.5 13 12H1z" /> },
  work: {
    word: 'shell.signWork',
    mark: (
      <circle
        className="stroke-muted-foreground"
        cx="7"
        cy="7"
        r="5"
        fill="none"
        strokeWidth="2"
        strokeDasharray="23 9"
      />
    ),
  },
  waits: {
    word: 'shell.signWaits',
    mark: <path className="fill-foreground" d="M3 2.5h2.75v9H3zM8.25 2.5H11v9H8.25z" />,
  },
  new: { word: 'shell.signNew', mark: <circle className="fill-brand" cx="7" cy="7" r="4" /> },
  quiet: { word: 'shell.signQuiet', mark: <path className="fill-faint" d="M3 6h8v2H3z" /> },
  ended: {
    word: 'shell.signEnded',
    mark: (
      <path
        className="stroke-muted-foreground"
        d="M2.5 7.5 5.5 10.5 11.5 3.5"
        fill="none"
        strokeWidth="1.75"
      />
    ),
  },
} as const satisfies Record<RailListRowState, { word: string; mark: ReactElement }>

export type StateSignProps = {
  state: RailListRowState
}

/**
 * One state's sign, 14 px, in its shape and ink, named for a screen reader.
 *
 * @useWhen An app's own list draws the state of a thing the rail's list shows too.
 * @neverWhen The rows are the rail's own: a `RailListRow` takes `state`.
 * @instead Status
 *
 * @example
 * <StateSign state="asks" />
 */
export function StateSign({ state }: StateSignProps): ReactElement {
  const t = useMessages(shell)
  const { word, mark } = STATE_SIGNS[state]
  return (
    <svg
      viewBox="0 0 14 14"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the inline SVG is the image
      role="img"
      aria-label={t(word)}
      data-state-sign={state}
      className="size-3.5 shrink-0 self-center"
    >
      {mark}
    </svg>
  )
}
