import type { BeltProps } from './belt'

/**
 * Hand-authored guard for `belt` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject; `closed`
 * is dropped on eject.
 */

// basalt:guard requires
type CalledItem = { id: string; label: string; state?: 'working' | 'stuck' }
type CalledBelt = {
  'aria-label': string
  stations: readonly { id: string; label: string; items: readonly CalledItem[] }[]
  onStationPress?: (station: string) => void
  onItemPress?: (item: string, station: string) => void
}

export const requiresBelt = (
  c: CalledBelt,
): Pick<BeltProps, 'aria-label' | 'stations' | 'onStationPress' | 'onItemPress'> => c

// basalt:guard closed
// @ts-expect-error a belt is named
export const unnamed: BeltProps = { stations: [] }
