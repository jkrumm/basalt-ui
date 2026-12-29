---
name: Strips
use when: 'each single value matters and its spread too: durations by product, sizes by team, response times by host'
never when: 'the values are points over time (use Lines or Scatter), or one total per row is the answer (use Bars)'
instead: [Scatter, Bars]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Strips

Every value of a row as a dot, with the middle half and the median.

## Signature

```ts
Strips<D>(props: StripsProps<D>): ReactElement
  className?: string  // Appended to the root element's own class — never replaces it
  style?: CSSProperties  // Merged onto the root element's own inline style, if it has one
  label: string
  data: readonly D[]  // One datum per dot, in any order
  getRow: (d: D) => string  // The row a datum sits on (a product, a host)
  rows?: readonly string[]  // Explicit row order, top to bottom
  formatRow?: ((row: string) => string)  // A row's axis label
  getValue: (d: D) => number | null  // The dot's value on the x axis; `null` draws none
  getName?: ((d: D) => string)  // What a dot is called: the title of its tooltip
  scale?: "linear" | "log"  // `'log'` for values over several orders of size (minutes to weeks)
  domain?: readonly [number, number]  // `[min, max]` of the axis
  format?: ((v: number) => string)  // Tick, median and tooltip text for a value
  xTicks?: readonly number[]  // The exact tick values
  xTitle?: string  // The x axis name with its unit
  rowEnd?: ((row: string) => string)  // A figure at the end of each row (how many values), right aligned
  tooltip?: false | { rows?: ((d: D) => readonly Omit<ChartTooltipRow, "status">[]) | undefined; }  // Rows after the value row (a split of it)
  focus?: FocusSource<D>  // `useChartFocus(data, …)`: pointing at a dot or stepping with the arrow keys focuses it and it takes a ring
  selection?: ChartSelection<D>  // A click, a tap and Enter propose the dot under the pointer or focus, a click on blank ground `null`; the selected dot takes a ring in the brand color
  actions?: readonly Action<D>[]  // What a dot offers, in a menu on a right click, a long press and Shift+F10: the same list a `DataTable` takes as `rowActions`
  stats?: boolean | ((row: string) => boolean)  // Whether a row draws its middle half and median
  height?: number | "fill" | ResponsiveChartHeight  // A fixed height, or `'fill'` (a `ChartCard` box) to take the parent's
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the tile prints
```

`Action`, `Empty`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Action, Empty, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`ChartSelection`, `FocusSource`, `StripsProps` import from `basalt-ui/charts`: `import type { ChartSelection, FocusSource, StripsProps } from 'basalt-ui/charts'`.

## Example

```tsx
<Strips
  label="Time to live by product"
  data={changes}
  getRow={(c) => c.product}
  getValue={(c) => c.minutes}
  getName={(c) => c.name}
  scale="log"
  format={duration}
/>
```
