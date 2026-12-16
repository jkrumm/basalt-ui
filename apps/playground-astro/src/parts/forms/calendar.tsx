import { Calendar } from 'basalt-ui/ui/calendar'
import type { ReactElement } from 'react'

export function Demo(): ReactElement {
  return (
    <Calendar
      aria-label="November 2026"
      defaultMonth="2026-11-01"
      today="2026-11-24"
      weekStart={1}
      marks={{ '2026-11-24': ['warn'] }}
    />
  )
}
