import type { ReactElement } from 'react'
import { SiteFacts, SiteSection } from '../../../src/static'

/** A row of three app names under a section heading, and a row of figures for the same heading. */
export function Parts(): ReactElement {
  return (
    <main>
      <SiteSection id="names" title="Three apps on one system">
        <SiteFacts
          facts={[
            { value: 'Meridian Ledger Pro', label: 'accounts' },
            { value: 'Harbor Relay Desk', label: 'dispatch' },
            { value: 'Quarry Notes Studio', label: 'field logs' },
          ]}
        />
      </SiteSection>
      <SiteSection id="figures" title="Figures">
        <SiteFacts
          facts={[
            { value: '0 kB', label: 'script on a content page' },
            { value: 'MIT', label: 'licence' },
            { value: '2', label: 'color schemes' },
          ]}
        />
      </SiteSection>
    </main>
  )
}
