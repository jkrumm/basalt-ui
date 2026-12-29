---
name: OrderGraph
use when: 'a plan or a chain of 5 to 100 steps, read for what can start and what decides the end'
never when: 'the reader pans a large record graph shared with a table (use `ChainView`), or the relation is a flow of quantities (a chart)'
instead: [ChainView, DataTable]
subpath: basalt-ui/cards
peers: []
slots: [order-alone, order-chain-line, order-chapter, order-columns, order-edge, order-graph, order-hangs, order-name, order-note, order-step, order-target]
---

# OrderGraph

The order of work: what can start, what each step waits for and which chain decides the end. Steps
stand in columns by what they wait for, their names whole; a wait another path already says is not
drawn, no line runs through a name, and the chain that decides the end is drawn bold. Steps that
wait for nothing and hold nothing back stand as a list below. Past `foldAbove` steps the steps of
a `chapter` are one mark that opens in place. Pointing at a step (or focusing it) lights what it
waits for and what waits for it. Where the columns do not fit (under 560 px of container, or under
170 px a column) it is a list, a blocker first, with one line through the deciding chain.

## Signature

```ts
OrderGraph<T>({ label, nodes, getId, waitsOn, step, mark, onPress, menu, critical, foldAbove, }: OrderGraphProps<T>): ReactElement
  label: string  // The accessible name of the graph
  nodes: readonly T[]  // Every step, in reading order: it breaks ties in the layout
  getId: (node: T) => string
  waitsOn: (node: T) => readonly (string | OrderWait)[]  // The ids of the steps this one waits on; `{ id, note }` for a wait with words of its own ("7 days later"), written on its line
  step: (node: T) => OrderStepFace
  mark?: ((node: T) => ReactNode)  // The mark before a step's name, the app's own sign for its state, drawn in a 12 px box
  onPress?: ((node: T) => void)  // A click or Enter on a step without an `href`
  menu?: ((node: T) => readonly MenuEntry[])  // A step's menu: right click, long press and Shift+F10, followed by Open for a pressable step
  critical?: readonly string[]  // The ids of the chain that decides the end, its first step first, where the app already knows it
  foldAbove?: number  // With more steps than this, the steps of a chapter are one mark that opens
```

`OrderGraphProps`, `OrderStepFace`, `OrderWait` import from `basalt-ui/cards`: `import type { OrderGraphProps, OrderStepFace, OrderWait } from 'basalt-ui/cards'`.

## Example

```tsx
<OrderGraph
  label="Steps of the plan"
  nodes={steps}
  getId={(s) => s.id}
  waitsOn={(s) => s.waitsOn}
  step={(s) => ({ name: s.name, chapter: s.chapter, weight: s.minutes })}
  mark={(s) => <StateDot state={s.state} />}
  onPress={(s) => open(s.id)}
/>
```
