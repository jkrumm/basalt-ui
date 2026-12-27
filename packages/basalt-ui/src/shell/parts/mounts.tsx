/**
 * Where the nav parts sit in the grid. The rail and the section bar both render on the server and CSS
 * shows one (concept decision 7), so there is no hydration flash and no second rendering path.
 * Each part is wrapped in its grid cell here, so replacing a part never touches the frame.
 */
import { useEffect, useEffectEvent } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { useRailControl } from './grid'
import { PhoneDrawer } from './mobile/section-nav/drawer'
import type { PhoneNavProps } from './mobile/section-nav/host'
import { PRINT_OFF } from './print'
import { Rail } from './rail'
import type { RailProps } from './rail'
import { SectionColumn } from './section-column'
import type { SectionColumnProps } from './section-column'

export function RailMount({ pathname, ...props }: RailProps & { pathname: string }): ReactElement {
  const rail = useRailControl()
  const open = rail.over === true && !rail.collapsed
  const close = useEffectEvent((): void => {
    if (open) rail.setCollapsed(true)
  })
  // A tap on a destination is the end of the visit.
  useEffect(() => close(), [pathname])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !event.defaultPrevented) close()
    }
    // As More on a phone: any link in the rail ends the visit, the current route's own included,
    // which changes no pathname.
    const onClick = (event: MouseEvent): void => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (link !== null && link.closest('[data-slot="shell-rail"]') !== null) close()
    }
    // key-listener: Escape closes the rail while it lies over the page, a layer and no command
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
    }
  }, [open])
  return (
    <div
      className={cn(
        'hidden min-h-0 [grid-area:rail] md:block',
        open && 'relative z-chrome',
        PRINT_OFF,
      )}
    >
      {open && (
        // The press outside: it closes the rail and reaches nothing under it.
        <div
          aria-hidden="true"
          data-slot="shell-rail-backdrop"
          className="fixed inset-0"
          onClick={() => rail.setCollapsed(true)}
        />
      )}
      <div
        className={cn(
          'h-full',
          open &&
            'absolute inset-y-0 start-0 w-(--basalt-shell-rail-open-w) border-e border-border bg-card shadow-overlay',
        )}
      >
        <Rail {...props} />
      </div>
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
