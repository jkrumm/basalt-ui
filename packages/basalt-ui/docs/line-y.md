---
name: lineY
use when: 'a custom series draws a line of its own: a fitted trend, a forecast segment'
never when: 'the line is a metric (`mark: ''line''`)'
instead: [Lines, CartesianChart]
subpath: basalt-ui/charts
peers: []
slots: []
---

# lineY

A line through y over the x of each datum.

## Signature

```ts
lineY<TDatum>(source: Iterable<TDatum>): ChartMark<TDatum, number, number>
```

`ChartMark` import from `basalt-ui/charts`: `import type { ChartMark } from 'basalt-ui/charts'`.

## Example

```tsx
lineY(rows, { x: (d) => d.at, y: fit, stroke: ink(), strokeDasharray: '4 4' })
```
