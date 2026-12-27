import { FilterSet, ViewTabs, filter } from 'basalt-ui/controls'
import type { ReactElement } from 'react'
import { runs } from './fixtures'

export function Demo(): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <ViewTabs state={runs.field.tab} label="Runs view" />
      <FilterSet
        specs={[filter(runs.field.region, 'Region'), filter(runs.field.status, 'Status')]}
      />
    </div>
  )
}
