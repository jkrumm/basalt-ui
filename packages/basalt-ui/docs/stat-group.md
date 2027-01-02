---
name: StatGroup
use when: 'a page shows several headline figures side by side, a status bar or a row of KPIs'
never when: 'there is one figure (use a stat card), the figures are bare counts of what a card lists (put them in its footer) or need a chart each (use chart cards)'
instead: [StatCard, ChartCard]
subpath: basalt-ui/cards
peers: []
slots: [stat-group, stat-group-message, stat-scroll]
---

# StatGroup

A row of `StatCell`s on shared tracks. `strip` draws them on one surface, ruled into cells, for
the status bar of a dashboard; `cards` draws one card each with the headline bands aligned across
them, two to a line in a narrow container. A cell fills the tracks it declares and the rest
collapse, so a loading cell is already its final height. Cells that all fail alike, or are all empty
for one cause, say it once and the others stand blank by design; `states="cell"` has each cell say
it. Every cell of a `strip`, `cards` or `flush` group carries a baseline: a delta naming its base, a
verdict, a meter or a trend; a group of three or more bare numbers warns in development. `tiles` takes figures
with no base, each on its own tinted tile; a tile wraps its title, subtitle and foot line instead of cutting them.
Three `tiles` with no meter, chart or rows stand in one row where the widest figure fits a third of
the group, else one under the other.

## Signature

```ts
StatGroup({ variant, label, states, children, }: StatGroupProps): ReactElement | null
  variant: "flush" | "cards" | "strip" | "tiles"  // `strip` is one dense surface whose cells share their tracks; `cards` is one card per cell with the bands aligned across them, two to a line when the container is narrow
  label?: string  // Names the group for assistive tech (`Recovery`)
  states?: "cell" | "group"  // Who says a failure or an empty cause every cell shares; default 'group'
  children: StatCellElement | readonly StatCellElement[]
```

`StatGroupProps` import from `basalt-ui/cards`: `import type { StatGroupProps } from 'basalt-ui/cards'`.

## Example

```tsx
<StatGroup variant="tiles" label="The change in numbers">
  <StatCell title="Build time" value={42} unit="s" />
</StatGroup>
<StatGroup variant="strip" label="Fleet health">
  <StatCell icon={Rocket} title="Deploys" value={164} delta={{ value: '+12%', polarity: 'up-good', label: 'vs prior 7 days' }} chart={(box) => <Sparkline points={perDay} height={box.height} sentence="Deploys per day" />} phase={query} />
  <StatCell icon={Clock} title="Median duration" value={174} unit="s" delta={{ value: '-14 s', polarity: 'up-bad', label: 'vs prior 7 days' }} phase={query} />
</StatGroup>
```
