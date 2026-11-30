---
name: CardFigure
use when: 'a hand-built frame leads with one figure the way a ChartCard does'
never when: 'the frame is a ChartCard (pass `figure`) or a StatCard (its own figure)'
subpath: basalt-ui/cards
peers: ['@base-ui/react', react-day-picker]
slots: []
---

# CardFigure

The headline figure of a hand-built frame: label, value with unit and delta, readout line and facts.

## Signature

```ts
CardFigure({ figure, phase, }: { figure: FrameFigure; phase?: RegionPhase; }): ReactElement
  figure: FrameFigure
  phase?: RegionPhase
```

`FrameFigure` import from `basalt-ui/cards`: `import type { FrameFigure } from 'basalt-ui/cards'`.

## Example

```tsx
<CardFigure figure={{ label: 'Lowest ask', value: '2.418', unit: 'ETH' }} />
```
