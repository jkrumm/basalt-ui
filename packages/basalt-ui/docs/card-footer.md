---
name: CardFooter
use when: 'a hand-built frame closes with its source, its time or a count of what it shows'
never when: 'the frame is shipped (pass `footer`) or the text is the frame''s headline'
instead: [FootFacts, ChartCard, StatCard]
subpath: basalt-ui/cards
peers: []
slots: []
---

# CardFooter

The footer on a hand-built frame's shell: two facts, or a status line with one fact at its end.

## Signature

```ts
CardFooter({ footer, legend, phase, }: { footer: FrameFooter; legend?: readonly LegendEntry[] | undefined; phase?: RegionPhase; }): ReactElement | null
  footer: FrameFooter
  legend?: readonly LegendEntry[]  // A legend on the footer's start side: one swatch, label and value per entry
  phase?: RegionPhase
```

`FrameFooter`, `LegendEntry` import from `basalt-ui/cards`: `import type { FrameFooter, LegendEntry } from 'basalt-ui/cards'`.

## Example

```tsx
<CardFooter footer={{ line: ['Showing 18 of 18', '2 muted'], end: { label: 'Evaluated', value: '14:20' } }} />
```
