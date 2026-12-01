// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:seam-track
import { type Format, useFormat } from 'basalt-ui'
import { chartLabels, useChartFocus } from 'basalt-ui/charts'
export type Span = { name: string; startMs: number; durationMs: number }
const seconds = (f: Format, ms: number) => `${f.number(ms / 1000, { maximumFractionDigits: 1 })} s`
const read = (f: Format, s: Span): string => `${s.name}: ${seconds(f, s.durationMs)}`
const INK = 'data-[spot=inside]:text-on-brand'
const SHARE = 0.7 // three of four grid columns, less the gap
export function SeamTrack({ spans }: { spans: readonly Span[] }) {
  const f = useFormat()
  const domain = [0, Math.max(...spans.map((s) => s.startMs + s.durationMs))] as const
  const axis = chartLabels.axis({ domain, format: (ms) => seconds(f, ms), share: SHARE })
  const focus = useChartFocus(spans, { announce: (s) => read(f, s) })
  return (
    <div className="@container flex flex-col gap-2">
      <p className="text-sm">{focus.readout(`${spans.length} spans`, (s) => read(f, s))}</p>
      <div className="grid grid-cols-4 gap-x-2">
        <div className="relative col-span-3 col-start-2 h-4">
          {axis.ticks.map((t) => (
            <span key={t.at} {...t.label}>
              {t.text}
            </span>
          ))}
        </div>
      </div>
      {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
      <div {...focus.target} aria-label="Spans on a time axis" className="flex flex-col gap-1">
        {spans.map((s, i) => {
          const [x0, x1] = [axis.at(s.startMs), axis.at(s.startMs + s.durationMs)]
          const label = { key: s.name, text: seconds(f, s.durationMs), from: x0, to: x1 }
          const row = chartLabels.row([label], { share: SHARE, grid: axis.ticks })
          const bar = { '--l': `${x0 * 100}%`, '--w': `${(x1 - x0) * 100}%` } as React.CSSProperties
          return (
            <div key={s.name} {...focus.item(i)} className="grid grid-cols-4 items-center gap-x-2">
              <div className="truncate text-sm">{s.name}</div>
              <div className="relative col-span-3 h-5" style={bar}>
                {row.lines.map((t) => (
                  <span key={t.at} {...t.line} />
                ))}
                <div className="absolute inset-y-0 left-(--l) w-(--w) rounded-chip bg-brand-fill" />
                {row.placed.map((l) => (
                  <span key={l.key} {...l.props} className={`${l.props.className} ${INK}`}>
                    {l.text}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {focus.live}
    </div>
  )
}
// #endregion
