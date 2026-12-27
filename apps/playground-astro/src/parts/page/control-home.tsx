import { ControlHome, ControlView, filter } from 'basalt-ui/controls'
import type { ReactElement } from 'react'
import { runs } from './fixtures'

export function Demo(): ReactElement {
  return (
    <ControlHome home="aside">
      <ControlView spec={filter(runs.field.region, 'Region')} />
      <ControlView spec={filter(runs.field.status, 'Status')} />
    </ControlHome>
  )
}
