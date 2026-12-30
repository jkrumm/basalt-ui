---
name: Meter
use when: 'a value sits on a scale with named zones or a target (a training load, a quota), or a few states or parts are the message'
never when: 'the value is progress toward a goal (use Progress), a state per run or host (use MiniBars) or a trend (use Sparkline)'
instead: [Progress, StatCard, BarList]
subpath: basalt-ui/ui/meter
peers: []
slots: [meter]
---

# Meter

A value against a scale, in four forms. A **scale** (`value`, `max`): with `zones` the track is
tinted by zone, a marker sits at the value and the active zone's word is printed under it, so a
verdict is never color alone (every zone must carry a `label`); without zones it is a bar, and a
`target` draws a bullet bar with its readout beside it. `bands` (one or two ends, never with
`zones`) shades two or three qualitative ranges behind a thinner bar, darkest at the low end, in a
12 px track; a value past `max` fills the track and adds a caret past its end, and the readout
keeps the true number. **Segments** (`segments`): several states
side by side under a count ("2/3 met") and a verdict word. **Parts** (`parts`): parts of a total,
each as wide as its share, with an optional `legend`. In segments and parts the `common` tone
(default `good`) and `neutral` are quiet and every other tone is full. `sentence` says what the
meter shows and is its accessible name. A part's `href` links its legend entry and track segment;
the legend is shown automatically and is the keyboard path. `format` prints
a value (default the page locale's number) and `caption` the words after it that name it on screen
("US$13.89 spent", "of 150 listed"). `ticks` mark a range's ends or a limit on the track, `cause`
says why in a line under the readout. `bare` draws a scale as the track alone, with no readout
and no zones, for a table cell or a status strip whose words sit elsewhere; a value above the
minimum always keeps a 4 px stub of fill. A part's `quiet` overrides the strength its tone gets
from the rule above, so two parts of one hue read apart, and its `outline` draws it unfilled, a
state not started yet, and its `innerLine` draws a line inside the edge of a filled part. Parts that are categories take `series` (a `groupTokens` ref) instead of a
tone, so the track and the legend share the color of the app's charts. A part's `detail` is one sentence printed in a muted line under the readout
while that part is focused (it needs `focus`, and a screen reader hears it only through the focus's
`announce`); a meter with a detail reserves that line (16 px and the 4 px gap, two lines at most), so
a `StatCard` `height` for it is 48 px at least without a legend. A stacked scale is an 8 px track and a 16 px readout under a
4 px gap, so 28 px (`bands` adds 4, a tick row 20, a `cause` its lines); a `StatCard` `height` below that
clips the readout, so a meter in its chart slot sets `height={28}` at least. A list of meters
joins one `useChartFocus` through the seam: the list spreads `focus.target`, each meter
`focus.item(i)`, and the page renders `focus.live` once.

## Props

### `Meter`

```ts
Meter(props: MeterProps): ReactElement
  // either value + max, value + max + bands, value + max + bare, value + max + size + name, value + max + size + upright, segments + caption or parts
  sentence: string  // What the meter shows, in one sentence ("ROAS 4.3x against a 2.5x target"): its accessible name
  value?: number | null  [with bare]
  min?: number  [with bare]
  max?: number  [with bare | parts]
  zones?: readonly [MeterZone, MeterZone, ...MeterZone[]]
  format?: (v: number) => string  [with bare | parts]
  caption?: string  [with segments | parts]  // Words after the value that name it on screen: "spent", "of 150 listed"
  bands?: MeterBands  [with bare]
  className?: string  // Layout only (`max-w-xs`, `mt-2`)
  cause?: string  [with segments | parts]  // Why the meter reads as it does, one muted line under the readout ("70 % under 0.40")
  size?: "sm"
  state?: MeterState
  upright?: false | true
  tone?: "neutral" | "accent" | "good" | "warn" | "bad" | "info" | null  [with bare]
  bare?: true
  readout?: false  // `false` drops the readout's value and its caption: a figure that already prints the value says it once
  ticks?: readonly [number] | readonly [number, number]  // One or two values marked across the track, each with its `format`ted number under it: a range's two ends or one limit
  target?: number  [with bare]  // The bar a value is read against (a bullet bar): one tall tick across the track
  layout?: "inline" | "stacked"  [with parts]  // `inline` writes the readout beside the track on one line
  name?: string  // The scale's name in front of the track, for one inline line of 32 px (name, a 4 px track, value)
  segments?: readonly MeterSegment[]
  parts?: readonly MeterPart[]
  verdict?: string  [with segments]  // The verdict word beside the count ("At risk")
  legend?: boolean  [with parts]  // A key under the track: each part's dot, size and name
  common?: Tone  [with segments | parts]  // The tone drawn quiet, with `neutral`; every other tone is full
  focus?: ListFocus<unknown>  [with segments | parts]  // The one focus seam over the segments or parts (`useChartFocus` over the same array): arrow keys and a pointer walk them, the readout names the focused one and the page renders `focus.live`
```

## `meterVariants`

Part `meter`.

- `tone`: `neutral`, `accent`, `good`, `warn`, `bad`, `info` (default `neutral`)

## Slots

- `meter`, `data-name="meter"`
