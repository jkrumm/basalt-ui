---
name: lollipop
use-when: ranked values on stems from zero, each dot in the status its value means
---

The dots are a `dot` series with `paint`: a status per datum, closed to the tone set, each state named once in the legend. Leave the common state `undefined`, so it draws in the series color, and give the tone to the few that need a hand.

The stems are a custom series with `legend: false` and `tooltip: false`: `ruleX` from zero to each value, in `ink(d)`, so a held focus dims them with the dots. A zero reference line is the baseline.

```tsx
import { type Format } from 'basalt-ui'
import { link } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'

export type Objective = { name: string; left: number }
const percent = (f: Format, v: number): string =>
  f.percent(v, { digits: 1, signDisplay: 'exceptZero' })

/** Dots that carry their status, on stems a custom series draws from zero. */
export const lollipop = (f: Format, dots: SeriesColor, stems: SeriesColor): Series<Objective>[] => [
  {
    mark: 'custom',
    key: 'stems',
    label: 'Stems',
    color: stems,
    swatch: 'line',
    legend: false,
    tooltip: false,
    y: (o) => o.left,
    draw: ({ rows, ink }) => [
      link(rows, {
        x1: (o) => o.name,
        x2: (o) => o.name,
        y1: () => 0,
        y2: (o) => o.left,
        stroke: (o) => ink(o),
      }),
    ],
  },
  {
    mark: 'dot',
    key: 'left',
    label: 'Budget left',
    color: dots,
    y: (o) => o.left,
    format: (v) => percent(f, v),
    // The common state keeps the series color; the two that need a hand take their tone.
    paint: (o) =>
      o.left < 0
        ? { tone: 'bad', label: 'Exhausted' }
        : o.left < 0.25
          ? { tone: 'warn', label: 'At risk' }
          : undefined,
  },
]
```
