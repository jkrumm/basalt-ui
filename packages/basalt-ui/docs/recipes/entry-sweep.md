---
name: entry-sweep
use-when: a chart on a site that draws in from the left once when the page loads
---

On a site that imports `basalt-ui/static.css`, the wrapper of the chart takes `chart-draw`: the plot is clipped from the left and opens once, after a short pause, then holds. Use it on a chart in view at load, not one below the fold.

Reduced motion needs no code: the utility sits inside the motion guard, so the plot is whole.

An app has no such sheet. Its bars and rows arrive on their own clock through `enterDelay`, which a part wears as its enter; set none and nothing moves.

```tsx
import type { ReactElement, ReactNode } from 'react'

/** A site's chart draws in from the left once: the wrapper takes `chart-draw` from `basalt-ui/static.css`. */
export function SweptChart(props: { children: ReactNode }): ReactElement {
  return <div className="chart-draw">{props.children}</div>
}
```
