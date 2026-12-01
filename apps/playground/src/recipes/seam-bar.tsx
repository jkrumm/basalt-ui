// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:seam-bar
import { chartLabels, useChartFocus } from 'basalt-ui/charts'
import { BASALT } from 'basalt-ui/tokens'

export type Part = { label: string; value: number; color: string }

/** `track` is the bar's width in px: a part names itself only where its label fits. */
export function SeamBar({ parts, track }: { parts: readonly Part[]; track: number }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0)
  const focus = useChartFocus(parts, { announce: (p) => `${p.label}: ${p.value}` })
  return (
    <div className="flex flex-col gap-2">
      <div className="text-sm">
        {focus.readout(`${total} in total`, (p) => `${p.label}: ${p.value}`)}
      </div>
      <div
        {...focus.target}
        // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
        aria-label="Parts of the whole"
        className="flex h-8 overflow-hidden rounded-chip"
      >
        {parts.map((p, i) => (
          <div
            key={p.label}
            {...focus.item(i)}
            className="flex w-(--share) items-center justify-center truncate bg-(--part) text-xs"
            style={
              { '--share': `${(p.value / total) * 100}%`, '--part': p.color } as React.CSSProperties
            }
          >
            {chartLabels.fits(
              p.label,
              { width: (p.value / total) * track },
              { size: BASALT.text.xs, pad: 4 },
            )
              ? p.label
              : null}
          </div>
        ))}
      </div>
      {focus.live}
    </div>
  )
}
// #endregion
