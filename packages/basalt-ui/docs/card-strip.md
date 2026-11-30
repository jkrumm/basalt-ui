---
name: CardStrip
use when: 'a hand-built frame states two or more headline stats beside its body'
never when: 'the frame is a DataPanel or a ChartCard (pass `strip`) or the stats stand alone on the page (`StatGroup`)'
subpath: basalt-ui/cards
peers: ['@base-ui/react', react-day-picker]
slots: []
---

# CardStrip

A stat strip inside a hand-built frame's inset, hairline-divided, edge to edge.

## Signature

```ts
CardStrip({ stats, phase, }: { stats: FrameStrip; phase?: RegionPhase; }): ReactElement
  stats: FrameStrip
  phase?: RegionPhase
```

`FrameStrip` import from `basalt-ui/cards`: `import type { FrameStrip } from 'basalt-ui/cards'`.

## Example

```tsx
<CardStrip stats={[{ label: 'Spend', value: '$643.6K' }, { label: 'Sales', value: 2488 }]} phase="other" />
```
