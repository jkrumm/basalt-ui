import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { LEADS } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { LeadsTrend } from '../../recipes/trend-line'

/** The trend-line recipe as a page (`docs/recipes/trend-line.md`). */
function LeadsTrendRoute(): ReactElement {
  return (
    <Page area="recipe-trend-line">
      <PageBar title="Trend line" />
      <LeadsTrend months={LEADS} colors={REACH} />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/trend-line')({
  staticData: { title: 'Trend line' },
  component: LeadsTrendRoute,
})
