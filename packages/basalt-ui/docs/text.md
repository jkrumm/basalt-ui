---
name: text
use when: 'a mark needs its value or name written beside it; place it with `chartLabels`'
never when: 'a bar prints its own value (`values` on the bar series)'
instead: [Bars, chartLabels]
subpath: basalt-ui/charts
peers: []
slots: []
---

# text

A word per datum, placed at a point.

## Signature

```ts
text<TDatum>(source: Iterable<TDatum>): ChartMark<TDatum, number, number>
```

`ChartMark` import from `basalt-ui/charts`: `import type { ChartMark } from 'basalt-ui/charts'`.

## Example

```tsx
text(placed, { x: (l) => l.x, y: (l) => l.y, text: (l) => l.text, fill: BASALT.ink, fontSize: BASALT.text.micro })
```
