import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { FLOOR, FLOOR_ALERT } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { BelowAlert } from '../../recipes/threshold-recolor'

/** The threshold-recolor recipe as a page (`docs/recipes/threshold-recolor.md`). */
function BelowAlertRoute(): ReactElement {
  return (
    <Page area="recipe-threshold-recolor">
      <PageBar title="Threshold recolor" />
      <BelowAlert prices={FLOOR} alert={FLOOR_ALERT} colors={REACH} />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/threshold-recolor')({
  staticData: { title: 'Threshold recolor' },
  component: BelowAlertRoute,
})
