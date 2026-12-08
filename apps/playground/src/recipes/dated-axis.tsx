// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:dated-axis
import { useFormat } from 'basalt-ui'
import { chartLabels, useChartFocus } from 'basalt-ui/charts'

export type Dated = { id: string; title: string; at: Date }
type Props = { items: readonly Dated[]; now: Date; days?: number; label: string }

/** What waits for a date, soonest first: no value and no end, so only its date places it. */
export function DatedAxis({ items, now, days = 90, label }: Props) {
  const f = useFormat()
  const day = (d: Date) => f.date(d, 'day', { timeZone: 'UTC' }) // the axis ticks are UTC days
  const read = (d: Dated) => `${d.title}, ${day(d.at)}`
  const end = new Date(now.getTime() + days * 86_400_000)
  const axis = chartLabels.axis({ domain: [now, end], nice: false, format: day })
  const focus = useChartFocus(items, { announce: read })
  return (
    <div className="@container flex flex-col gap-1">
      <p className="text-sm">{focus.readout(`${day(now)} to ${day(end)}`, read)}</p>
      <div {...focus.target} aria-label={label} className="relative h-5">
        {axis.ticks.map((t) => (
          <span key={t.at} {...t.line} />
        ))}
        {items.map((d, i) => (
          <span
            key={d.id}
            {...focus.item(i)}
            className="absolute top-1/2 left-(--at) size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-fill"
            style={{ '--at': `${axis.at(d.at) * 100}%` } as React.CSSProperties}
          />
        ))}
      </div>
      <div className="relative h-4 border-t">
        {axis.ticks.map((t) => (
          <span key={t.at} {...t.label}>
            {t.text}
          </span>
        ))}
      </div>
      {focus.live}
    </div>
  )
}
// #endregion
