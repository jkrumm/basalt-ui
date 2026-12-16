---
name: stacked-scales
use-when: series on three or more magnitudes over one x, where a shared axis would flatten the small one
---

- One pane per scale; series of one magnitude share a pane. A third y axis is not drawn: the chart keeps `y` and `y2`.
- Every pane takes one `cursor` group and one `y.gutter`, so one day is one pixel column in each: size the gutter to the widest tick label. Pass the same `focus` to every pane.
- A pane per scale costs height: three panes need `height="tall"` on the card, and the card grows to hold each pane's 160 px floor. A fourth scale is a fourth pane; past five panes use a table.
- The legend lists only the first pane's two series: the one-series panes draw no legend row.

```tsx
import { useFormat } from 'basalt-ui'
import { ChartCard, Lines, useChartFocus } from 'basalt-ui/charts'
export type Point = { day: Date; backlog: number; ready: number; affected: number; errors: number }
const TOKEN = { backlog: 'info', ready: 'good', errors: 'bad', affected: 'warn' } as const
const tone = (t: string) => ({ light: `var(--basalt-${t})`, dark: `var(--basalt-${t})` })
export const GROUP = 'scales' // one cursor group for every pane
export const GUTTER = 64 // one y gutter for every pane: the widest tick, `900k`, sets the width
const line = (key: keyof typeof TOKEN) => ({
  mark: 'line' as const,
  key,
  label: key,
  color: tone(TOKEN[key]),
  y: (d: Point) => d[key],
})
const TITLE = 'Backlog, errors and affected'
export function StackedScales({ rows }: { rows: Point[] }) {
  const f = useFormat()
  const focus = useChartFocus(rows, {
    announce: (d) =>
      `${f.date(d.day, 'day', { timeZone: 'UTC' })}: backlog ${d.backlog}, ready ${d.ready}, errors ${d.errors}, affected ${d.affected}`,
  })
  // The last tick is dropped: its label widens that pane's reserve.
  const days = rows.filter((_, i) => i % 12 === 0 && i < rows.length - 1).map((r) => r.day)
  const pane =
    (label: string, ticks: Date[], keys: (keyof typeof TOKEN)[]) =>
    ({ height }: { height: number | 'fill' }) => (
      <Lines
        label={label}
        data={rows}
        x={{ value: (d: Point) => d.day, ticks }}
        y={{ gutter: GUTTER }}
        cursor={GROUP}
        focus={focus}
        height={height}
        series={keys.map(line)}
      />
    )
  const panes = [
    { weight: 2, chart: pane('Backlog and ready', [], ['backlog', 'ready']) },
    { chart: pane('Errors', [], ['errors']) },
    { chart: pane('Affected', days, ['affected']) },
  ]
  return (
    <>
      <ChartCard title={TITLE} height="tall" panes={panes} />
      {focus.live}
    </>
  )
}
```
