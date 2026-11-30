import { createFileRoute } from '@tanstack/react-router'
import { Facts, Page, PageBar, Section } from 'basalt-ui/page'
import type { ReactElement } from 'react'

/**
 * Reached by URL, with no nav entry: while this page is open the root draws `AppShell layout="top"` over the same
 * `defineNav`: the nav is the header's link row, there is no rail, and an item's section column
 * still opens at the start edge. The phone keeps its section bar.
 */
function TopLayout(): ReactElement {
  return (
    <Page area="kit-top-layout">
      <PageBar title="Top layout" />
      <Section title="The frame">
        <Facts
          rows={[
            { label: 'Nav', value: 'Header link row' },
            { label: 'Rail', value: 'None' },
            { label: 'Section column', value: 'Start edge' },
            { label: 'Phone', value: 'Section bar' },
          ]}
        />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/top-layout')({
  staticData: { title: 'Top layout' },
  component: TopLayout,
})
