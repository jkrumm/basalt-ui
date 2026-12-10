/**
 * A board lane's width from the regular container tier: the lanes share their container's width,
 * each 12 to 18 rem. `Board` and the loading board of `DataTable` both draw it, under a
 * `@container` carrying `boardLanes(n)` and a `gap-2.5` row.
 */
import type { CSSProperties } from 'react'

export const BOARD_LANE_WIDTH =
  '@regular:w-[clamp(12rem,(100cqw-(var(--basalt-board-lanes)-1)*var(--spacing)*2.5)/var(--basalt-board-lanes),18rem)]'

/** The same lanes as grid tracks, for a board with rows: one grid keeps its headers and cells in line. */
export const BOARD_LANE_TRACKS =
  '@regular:grid-cols-[repeat(var(--basalt-board-lanes),clamp(12rem,(100cqw-(var(--basalt-board-lanes)-1)*var(--spacing)*2.5)/var(--basalt-board-lanes),18rem))]'

export function boardLanes(count: number): CSSProperties {
  return { '--basalt-board-lanes': count } as CSSProperties
}
