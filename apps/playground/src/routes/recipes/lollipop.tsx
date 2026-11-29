import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { SLOS } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { BudgetLollipop } from '../../recipes/lollipop'

/** The lollipop recipe as a page (`docs/recipes/lollipop.md`). */
function BudgetLollipopRoute(): ReactElement {
  return (
    <Page area="recipe-lollipop">
      <PageBar title="Lollipop" />
      <BudgetLollipop objectives={SLOS} colors={REACH} />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/lollipop')({
  staticData: { title: 'Lollipop' },
  component: BudgetLollipopRoute,
})
