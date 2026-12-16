// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
/** Synthetic days: backlog and ready near 50 000, errors near 600 000, affected near 50. */
export const seedPoints = (): Point[] =>
  Array.from({ length: 61 }, (_, i) => ({
    day: new Date(Date.UTC(2026, 9, 1 + i)),
    backlog: 48000 + Math.round(Math.sin(i / 7) * 6000) + i * 60,
    ready: 42000 + Math.round(Math.cos(i / 9) * 5000) + i * 40,
    affected: 20 + Math.round((Math.sin(i / 5) + 1) * 35),
    errors: 300000 + Math.round((Math.cos(i / 6) + 1) * 300000),
  }))

// #region recipe:stacked-scales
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
// #endregion
