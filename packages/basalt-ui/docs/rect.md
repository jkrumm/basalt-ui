---
name: rect
use when: '`marks` draws a cell or a span with data on all four edges'
never when: 'it is a bar (`mark: ''bar''` or `Bars`) or a named region of the plot (`zones`)'
instead: [Bars, CartesianChart]
subpath: basalt-ui/charts
peers: []
slots: []
---

# rect

A rectangle per datum between two x and two y values.

## Signature

```ts
rect<TDatum, const TXChannel extends Channel<NoInfer<TDatum>, ChartValue | null | undefined> | undefined = never, const TX1Channel extends Channel<NoInfer<TDatum>, ChartValue | null | undefined> | undefined = never, const TX2Channel extends Channel<NoInfer<TDatum>, ChartValue | null | undefined> | undefined = never, const TYChannel extends Channel<NoInfer<TDatum>, ChartValue | null | undefined> | undefined = never, const TY1Channel extends Channel<NoInfer<TDatum>, ChartValue | null | undefined> | undefined = never, const TY2Channel extends Channel<NoInfer<TDatum>, ChartValue | null | undefined> | undefined = never, const TXScaleId extends string | undefined = undefined, const TYScaleId extends string | undefined = undefined>(source: Iterable<TDatum>, options: RectCallOptions<TDatum, TXChannel, TX1Channel, TX2Channel, TYChannel, TY1Channel, TY2Channel, TXScaleId, TYScaleId>): CartesianChartMark<TDatum, MarkChannelOutput<TDatum, TXChannel, number>, RectPointYChannelOutput<TDatum, TYChannel, TY2Channel>, RectEndpointOutput<TDatum, TX1Channel, TXChannel> | RectEndpointOutput<TDatum, TX2Channel, TXChannel>, RectEndpointOutput<TDatum, TY1Channel, TYChannel> | RectEndpointOutput<TDatum, TY2Channel, TYChannel>, MarkScaleBindings<TXScaleId, TYScaleId>>
```

`Channel` import from `basalt-ui`: `import type { Channel } from 'basalt-ui'`.

## Example

```tsx
rect(rows, { x1: (d) => d.from, x2: (d) => d.to, y1: (d) => d.low, y2: (d) => d.high, fill: ink() })
```
