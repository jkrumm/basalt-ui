import type { ReactElement } from 'react'
import { factory } from '../../../docs/examples/factory-diagram'
import { SiteDiagram } from '../../../src/static'

/** The docs example between two screens of prose. */
export function Parts(): ReactElement {
  return (
    <main>
      <div className="h-[100vh]">before</div>
      <SiteDiagram story={factory} />
      <div className="h-[100vh]">after</div>
    </main>
  )
}
