---
name: ChartCard states
use when: 'a ChartCard must hold one height through loading, stale, error and empty, or the legend and tooltip contract is in question'
never when: 'you only need the props (read chart-card.md)'
instead: [ChartCard]
peers: []
slots: []
---

# ChartCard states

The height, phase, legend and tooltip rules of `ChartCard`. The props and the example are in
`chart-card.md`.

## Height

| `height`         | Chart box                                                     |
| ---------------- | ------------------------------------------------------------- |
| `auto` (default) | half the card's width, between 192 and 420 px, decided in CSS |
| `short`          | 160 px                                                        |
| `fill`           | the card's remainder; the card takes its parent's height      |

The slot always receives `height: 'fill'`, so the chart takes the box and never states its own. The
height is a container-class rule, not a measurement: the server HTML, the first paint and the hydrated
page agree.

## Phase

| Phase     | Box                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------- |
| `ready`   | the chart                                                                                                       |
| `loading` | a plot skeleton; the figure row shows bars                                                                      |
| `stale`   | the chart and an `Updating` line, `Could not refresh` after a failed refetch; with an age or a cause, the head  |
| `error`   | the error arm with Retry (none for a 403, drawn once for frames on one `retry`); a throwing slot lands here too |
| `empty`   | the cause and its action; `filtered` offers Clear filters                                                       |

A stale phase with a `dataAt` or a `message` (`{ tag: 'stale', dataAt, message }`, or a failed refetch of a
query) says both at the end of the title row instead of over the box; a press shows the whole cause. The card
keeps its height.

`empty` wins over `ready` and `stale` once the query settled; `loading` wins over everything. The phase
prints on the card and on the box as `data-phase`.

## Legend and tooltip

The legend is drawn by the chart, in its own markup, so it is in the server HTML. A series with
`failed: true` keeps its legend entry, which reads `unavailable`, draws nothing in the plot, and
leaves the phase on `ready`. The standalone `Legend` (`src/charts/parts/legend.tsx`) reads that word
from the message `common.unavailable`, so an app can override it through the provider's `messages`;
`CartesianChart` still prints the English default until it reads the key too.

The tooltip is the engine's, placed by the card portal inside the card on both axes and off the first
point's tick labels. It has no show or hide delay. A row's swatch is the series color, or a dashed rule
for a dashed series.
