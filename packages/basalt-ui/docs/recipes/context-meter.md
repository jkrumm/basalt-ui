---
name: context-meter
use-when: a model's context window as a field of cells, one per thousand tokens, each kind of content filling its own band
---

A `Waffle` of 20 columns and `unit: 1000` on token counts: one cell is a thousand tokens, and the grid is the window (200 cells for 200,000). The kinds (system, tools, files, chat, memory) fill it in order, each its own band; a last neutral `free` category takes what is left, so the cells always reach the window's end.

`accent` names the kind the reader asks about and takes the brand series color. The legend chips are the Waffle's own and carry each share; the figure above the meter is the used share, set in the card. A kind too small for one cell draws none and stays in the legend.

The idea is bencho's `context-meter` (MIT, github.com/cabralorenzo/bencho): dot i belongs to the kind whose running total it falls inside. The code here is ours, on `waffleY`.

```tsx
import { Waffle } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

export type Kind = { id: string; name: string; tokens: number }

const id = (k: Kind): string => k.id
const name = (k: Kind): string => k.name
const tokens = (k: Kind): number => k.tokens

/** The kinds in fill order, then the neutral last category that fills the window to 200 cells. */
export function windowKinds(used: readonly Kind[], window: number): Kind[] {
  const total = used.reduce((sum, k) => sum + k.tokens, 0)
  return [...used, { id: 'free', name: 'Free', tokens: Math.max(window - total, 0) }]
}

/** One cell per thousand tokens, twenty to a row; `ask` is the kind in the accent. */
export function ContextMeter(props: { kinds: readonly Kind[]; ask: string }): ReactElement {
  return (
    <Waffle
      label="Context window, one cell per thousand tokens"
      data={props.kinds}
      id={id}
      name={name}
      value={tokens}
      accent={props.ask}
      unit={1000}
      columns={20}
    />
  )
}
```
