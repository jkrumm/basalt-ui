/**
 * A board lane's width from the regular container tier: the lanes share their container's width,
 * each 12 rem at least, 11 from five lanes on so six fit a laptop. Few lanes grow further: the cap is
 * 96 rem over the lane count, held between 18 and 32 rem, so three lanes fill a wide page. `Board` and the loading board of `DataTable` both draw it, under a
 * `@container` carrying `boardLanes(n)` and a `gap-2.5` row.
 */
import type { CSSProperties } from 'react'

export const BOARD_LANE_WIDTH =
  '@regular:w-[clamp(max(11rem,min(12rem,(16-var(--basalt-board-lanes))*1rem)),(100cqw-(var(--basalt-board-lanes)-1)*var(--spacing)*2.5)/var(--basalt-board-lanes),max(18rem,min(32rem,96rem/var(--basalt-board-lanes))))]'

export function boardLanes(count: number): CSSProperties {
  return { '--basalt-board-lanes': count } as CSSProperties
}
