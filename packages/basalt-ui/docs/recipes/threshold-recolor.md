---
name: threshold-recolor
use-when: a line that changes color where it crosses a threshold (below an alert, over a budget)
---

Split the line into two series of the same data: one keeps the values at or above the threshold, the other the values at or below it, in its own pair from the series file. Add a point where the line crosses the threshold, so both halves end on it and the line stays joined.

Draw the threshold itself as a reference line: the color says which side a point is on, the rule says where the side ends. `colorBy` is the other tool, for a reading on the status ramp, not for one threshold.

```tsx
import type { Series, SeriesColor } from 'basalt-ui/charts'

export type Price = { at: Date; floor: number }

/** The rows with a point added where the line crosses `at`: both halves end on it, so they join. */
export function crossings(rows: readonly Price[], at: number): Price[] {
  return rows.flatMap((b, i) => {
    const a = rows[i - 1]
    if (a === undefined || (a.floor - at) * (b.floor - at) >= 0) return [b]
    const t = (at - a.floor) / (b.floor - a.floor)
    return [{ at: new Date(a.at.getTime() + t * (b.at.getTime() - a.at.getTime())), floor: at }, b]
  })
}

/** One line as two series: at or above the alert in the measure color, at or below it in the breach color. */
export const splitAt = (
  alert: number,
  measure: SeriesColor,
  breach: SeriesColor,
): Series<Price>[] => [
  {
    mark: 'line',
    key: 'floor',
    label: 'Floor',
    color: measure,
    y: (p) => (p.floor >= alert ? p.floor : null),
  },
  {
    mark: 'line',
    key: 'below',
    label: 'Below alert',
    color: breach,
    y: (p) => (p.floor <= alert ? p.floor : null),
  },
]
```
