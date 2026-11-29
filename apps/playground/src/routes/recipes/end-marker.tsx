import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { CHARGE } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { ChargePlan } from '../../recipes/end-marker'

/** The end-marker recipe as a page (`docs/recipes/end-marker.md`). */
function ChargePlanRoute(): ReactElement {
  return (
    <Page area="recipe-end-marker">
      <PageBar title="End marker" />
      <ChargePlan steps={CHARGE} color={REACH.measure} />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/end-marker')({
  staticData: { title: 'End marker' },
  component: ChargePlanRoute,
})
