/**
 * The start page: the demo company at a glance, over the links to the pages the nav does not list.
 */
import { msg } from '@lingui/core/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Page } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { label } from '../demo/i18n'
import { StartCompany } from '../demo/start/company'
import { MorePages } from '../demo/start/more-pages'

function IndexRoute(): ReactElement {
  return (
    <Page area="home">
      <StartCompany />
      <MorePages />
    </Page>
  )
}

export const Route = createFileRoute('/')({
  staticData: { title: label(msg`Tour`) },
  component: IndexRoute,
})
