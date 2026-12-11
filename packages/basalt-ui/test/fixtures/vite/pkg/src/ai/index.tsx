import type { ReactElement } from 'react'

/** A stand-in for partView: its text sits under the prose class, as the real part's does. */
export function partView(text: string): ReactElement {
  return <div data-slot="ai-text" className="basalt-prose">{text}</div>
}
