/**
 * The start page: the demo company at a glance.
 */
import { msg } from '@lingui/core/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Page } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { label } from '../demo/i18n'
import { StartCompany } from '../demo/start/company'

function IndexRoute(): ReactElement {
  return (
    <Page area="home">
      <StartCompany />
    </Page>
  )
}

export const Route = createFileRoute('/')({
  staticData: { title: label(msg`Start`) },
  component: IndexRoute,
})
