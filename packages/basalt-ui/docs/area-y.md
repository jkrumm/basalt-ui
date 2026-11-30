---
name: areaY
use when: 'a custom series or `marks` shades a region under values of its own'
never when: 'a metric is a series (`mark: ''line''` with `area`)'
subpath: basalt-ui/charts
peers: ['@tanstack/charts', d3-scale]
slots: []
---

# areaY

A filled area from a baseline up to y, over the x of each datum.

## Signature

```ts
areaY<TDatum>(source: Iterable<TDatum>): ChartMark<TDatum, number, number>
```

`ChartMark` import from `basalt-ui/charts`: `import type { ChartMark } from 'basalt-ui/charts'`.

## Example

```tsx
areaY(rows, { x: (d) => d.at, y: (d) => d.forecast, fill: ink(), opacity: 0.15 })
```
