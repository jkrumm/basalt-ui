import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { GRID, NOW_HOUR, CHEAP } from '../../demo/chart-series'
import { REACH } from '../../demo/chart-series-colors'
import { GridPrice } from '../../recipes/forecast-segment'

/** The forecast-segment recipe as a page (`docs/recipes/forecast-segment.md`). */
function GridPriceRoute(): ReactElement {
  return (
    <Page area="recipe-forecast-segment">
      <PageBar title="Forecast segment" />
      <GridPrice hours={GRID} now={NOW_HOUR} cheap={CHEAP} colors={REACH} />
    </Page>
  )
}

export const Route = createFileRoute('/recipes/forecast-segment')({
  staticData: { title: 'Forecast segment' },
  component: GridPriceRoute,
})
