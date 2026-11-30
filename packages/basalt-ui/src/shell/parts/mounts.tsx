/**
 * Where the nav parts sit in the grid. The rail and the section bar both render on the server and CSS
 * shows one (concept decision 7), so there is no hydration flash and no second rendering path.
 * Each part is wrapped in its grid cell here, so replacing a part never touches the frame.
 */
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { PhoneDrawer } from './mobile/section-nav/drawer'
import type { PhoneNavProps } from './mobile/section-nav/host'
import { PRINT_OFF } from './print'
import { Rail } from './rail'
import type { RailProps } from './rail'
import { SectionColumn } from './section-column'
import type { SectionColumnProps } from './section-column'

export function RailMount(props: RailProps): ReactElement {
  return (
    <div className={cn('hidden min-h-0 [grid-area:rail] md:block', PRINT_OFF)}>
      <Rail {...props} />
    </div>
  )
}

/** The section column's cell: empty, and 0 wide, while no item on the active path has sections. */
export function ColumnMount(props: SectionColumnProps): ReactElement {
  return (
    <div
      className={cn(
        'hidden min-h-0 min-w-0 overflow-hidden [grid-area:column] md:block',
        PRINT_OFF,
      )}
    >
      <SectionColumn {...props} />
    </div>
  )
}

export function PhoneNavMount(props: PhoneNavProps): ReactElement {
  return (
    <div className={cn('[grid-area:footer] in-data-keyboard:hidden md:hidden', PRINT_OFF)}>
      <PhoneDrawer {...props} />
    </div>
  )
}
