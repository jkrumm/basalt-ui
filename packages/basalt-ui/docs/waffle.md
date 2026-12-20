---
name: Waffle
use when: 'a few parts of one total should be countable, such as who holds what of a hundred'
never when: 'there are more than about eight parts (use a Treemap or a BarList), the values change over time (use Bars) or exact values matter more than the share (use a table)'
instead: [BarList, Treemap, Bars]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Waffle

Parts of a total as countable cells. By default there are a hundred cells, so one cell is one
percent, ten in a row, filled from the bottom left in the order of `data`. Cumulative rounding
makes the cells always add up to the whole, so a category may differ by one cell from its own
rounded share; a share too small for a cell draws none but stays in the legend, and a value of
zero or below draws nothing. The accent category takes the first series color, the next three the
following series colors, and every further one a neutral step, alternating solid and framed cells.
The legend under the grid and the chart's spoken name list every category with its share. Pointing
at a cell dims the other categories and shows the value, and the chart is one tab stop whose arrow
keys step through the drawn categories.

## Signature

```ts
Waffle<D>(props: WaffleProps<D>): ReactElement
  data: readonly D[]  // The categories, one per row, in the order they fill the grid and the legend lists them
  id: (d: D) => string  // A category's identity: `accent` names it, focus and motion follow it
  name: (d: D) => string  // The category's name in the legend and the tooltip
  value: (d: D) => number | null  // The category's size; `null`, zero or a negative number draws no cell
  accent?: string | null  // The id of the category in the first series color
  unit?: number  // The value of one cell
  columns?: number  // Cells per row
  format?: ((v: number) => string)  // Writes the values in the tooltip
  focus?: FocusSource<D>  // `useChartFocus(data, …)`: the hovered or arrowed category focuses its datum, the others dim
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the chart prints
  label: string
```

`Empty`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Empty, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`FocusSource`, `WaffleProps` import from `basalt-ui/charts`: `import type { FocusSource, WaffleProps } from 'basalt-ui/charts'`.
