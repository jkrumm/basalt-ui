import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Facts, Page, PageBar, Section } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

/**
 * Reached by URL, with no nav entry: while this page is open the root draws `AppShell layout="top"` over the same
 * `defineNav`: the nav is the header's link row, there is no rail, and an item's section column
 * still opens at the start edge. The phone keeps its section bar.
 */
function TopLayout(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-top-layout">
      <PageBar title={t`Top layout`} />
      <Section title={t`The frame`}>
        <Facts
          rows={[
            { label: t`Nav`, value: t`Header link row` },
            { label: t`Rail`, value: t`None` },
            { label: t`Section column`, value: t`Start edge` },
            { label: t`Phone`, value: t`Section bar` },
          ]}
        />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/top-layout')({
  staticData: { title: label(msg`Top layout`) },
  component: TopLayout,
})
