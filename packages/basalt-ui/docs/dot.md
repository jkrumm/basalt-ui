---
name: dot
use when: 'a custom series or `marks` places points the kit draws no series for (a stem''s head, an outlier ring)'
never when: 'the points are a metric (`mark: ''dot''`) or a line''s own `getMarker`'
instead: [Lines, CartesianChart]
subpath: basalt-ui/charts
peers: []
slots: []
---

# dot

One dot per datum.

## Signature

```ts
dot<TDatum>(source: Iterable<TDatum>): ChartMark<TDatum, number, number>
```

`ChartMark` import from `basalt-ui/charts`: `import type { ChartMark } from 'basalt-ui/charts'`.

## Example

```tsx
dot(rows, { x: (d) => d.at, y: (d) => d.v, r: 3, fill: ink() })
```
