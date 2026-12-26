/**
 * All pages: every demo page outside the rail, one card per group.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { RowList } from 'basalt-ui/cards'
import { CardGrid, Page } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { ALL_PAGES } from '../demo/all-pages'
import { label } from '../demo/i18n'

function AllPagesRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="all">
      <p className="text-sm text-muted-foreground">
        {t`The rail holds the example pages. These are the other pages, most of them built around one part.`}
      </p>
      <CardGrid min="list">
        {ALL_PAGES.map((group) => (
          <RowList
            key={group.heading.id}
            title={t(group.heading)}
            lines={2}
            bodyRows={group.pages.length}
            items={group.pages.map((page) => ({
              key: t(page.title),
              label: t(page.title),
              detail: t(page.about),
              detailLines: 'all' as const,
              href: page.href,
            }))}
          />
        ))}
      </CardGrid>
    </Page>
  )
}

export const Route = createFileRoute('/all')({
  staticData: { title: label(msg`All pages`) },
  component: AllPagesRoute,
})
