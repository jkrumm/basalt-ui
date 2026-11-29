import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { FLOOR, FLOOR_ALERT } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { FloorSpread } from '../../recipes/band'

/** The band recipe as a page (`docs/recipes/band.md`). */
function FloorSpreadRoute(): ReactElement {
  return (
    <Page area="recipe-band">
      <PageBar title="Band" />
      <FloorSpread days={FLOOR} alert={FLOOR_ALERT} colors={REACH} />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/band')({
  staticData: { title: 'Band' },
  component: FloorSpreadRoute,
})
