/**
 * A board lane's width from the regular container tier: the lanes share their container's width,
 * each 12 to 18 rem, 11 from five lanes on so six fit a laptop. `Board` and the loading board of `DataTable` both draw it, under a
 * `@container` carrying `boardLanes(n)` and a `gap-2.5` row.
 */
import type { CSSProperties } from 'react'

export const BOARD_LANE_WIDTH =
  '@regular:w-[clamp(max(11rem,min(12rem,(16-var(--basalt-board-lanes))*1rem)),(100cqw-(var(--basalt-board-lanes)-1)*var(--spacing)*2.5)/var(--basalt-board-lanes),18rem)]'

export function boardLanes(count: number): CSSProperties {
  return { '--basalt-board-lanes': count } as CSSProperties
}
