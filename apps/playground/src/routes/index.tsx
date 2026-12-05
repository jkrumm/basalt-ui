/**
 * The start page, in the two variants the owner picks from (`?variant=a` the gallery of live
 * miniatures, `?variant=b` the demo company at a glance), over the links to the pages the nav does
 * not list.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { useControl } from 'basalt-ui'
import { ViewTabs } from 'basalt-ui/controls'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import type { ReactElement } from 'react'
import { label } from '../demo/i18n'
import { StartCompany } from '../demo/start/company'
import { StartGallery } from '../demo/start/gallery'
import { MorePages } from '../demo/start/more-pages'

const start = defineControls({
  id: 'start',
  scope: 'page',
  fields: {
    variant: field.enum(['a', 'b'], 'b').labels({ a: label(msg`Gallery`), b: label(msg`Company`) }),
  },
})

function IndexRoute(): ReactElement {
  const { t } = useLingui()
  const [variant] = useControl(start.field.variant)
  return (
    <Page area="home">
      <PageBar
        tabs={{
          kind: 'controls-slot',
          count: 1,
          render: () => <ViewTabs state={start.field.variant} label={t`Start page variant`} />,
        }}
      />
      {variant === 'a' ? <StartGallery /> : <StartCompany />}
      <MorePages />
    </Page>
  )
}

export const Route = createFileRoute('/')({
  staticData: { title: label(msg`Tour`) },
  validateSearch: start.validateSearch,
  search: { middlewares: start.middlewares },
  component: IndexRoute,
})
