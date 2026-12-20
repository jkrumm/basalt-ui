---
name: Gauge
use when: 'one reading against a fixed scale is a card''s whole answer, such as a score or a load'
never when: 'several values sit side by side or in a table row (use Meter), the value is progress toward a goal (use Progress) or the trend is the answer (use Sparkline)'
instead: [Meter, Progress, StatCard]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Gauge

Gauge draws one value on a fixed scale as a ring open at the bottom, with the figure in the middle.
With `thresholds`, the current band's name stands under the figure, so a verdict is never color
alone. The ring and the meter's value stop at `min` and `max`; the figure keeps the true number.
Screen readers get the whole chart as one `meter`, named by `label`, reading the figure and band. It
takes no pointer or keys: everything is printed on it.

## Signature

```ts
Gauge(props: GaugeProps): ReactElement
  value: number | null  // The reading
  min?: number  // The start of the ring
  max?: number  // The end of the ring
  detail?: string  // One muted line under the ring ("of the weekly budget")
  tone?: Tone  // The ring's color where no threshold is reached
  thresholds?: readonly GaugeThreshold[]  // Named bands, in any order: the highest `from` the value reaches sets tone and state word
  format?: ((v: number) => string)  // Writes the figure
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the chart prints
  label: string
```

`Empty`, `Phase`, `QueryStateLike`, `Tone` import from `basalt-ui/cards`: `import type { Empty, Phase, QueryStateLike, Tone } from 'basalt-ui/cards'`.

`GaugeProps`, `GaugeThreshold` import from `basalt-ui/charts`: `import type { GaugeProps, GaugeThreshold } from 'basalt-ui/charts'`.

## Example

```tsx
<Gauge
  label="Training load"
  value={72}
  thresholds={[
    { from: 0, tone: 'good', label: 'Healthy' },
    { from: 70, tone: 'warn', label: 'Watch' },
    { from: 90, tone: 'bad', label: 'Critical' },
  ]}
/>
```
