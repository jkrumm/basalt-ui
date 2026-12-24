/**
 * The v3 legend: entries as data (`LegendEntry`), drawn by the chart so it is in the server HTML. A
 * failed entry keeps its swatch and name and reads `common.unavailable`; it draws nothing in the
 * plot (that is the series', see `toEngineSeries`) and never moves the phase off ready.
 *
 * The row itself (container-class swatches, wrapping, toggles, hit areas) is the one the engine
 * kinds already draw (`../legend`); this module is its v3 input and its one string.
 */
import type { ReactElement } from 'react'
import { charts } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { useFormat } from '../../core/format'
import type { Format } from '../../core/format'
import { formatValue } from '../../core/frame-figure'
import { legendColor } from '../../core/phase'
import type { LegendEntry } from '../contract'
import { ChartLegend } from '../legend'
import type { ChartSeries } from '../types'
import { cssColor } from './cartesian-adapt'

const none = (): void => {}
const empty: ReadonlySet<string> = new Set()

export type LegendProps = {
  entries: readonly LegendEntry[]
  /** Keys the viewer toggled off. */
  hidden?: ReadonlySet<string>
  /** Entries become buttons that call this with their key. Omitted, they are inert labels. */
  onToggle?: (key: string) => void
  /** A modifier click or a double click: this entry alone, again all of them. */
  onIsolate?: (key: string) => void
  onHighlight?: (key: string | null) => void
  /** Keeps the box and shows nothing: a chart with no marks names no series. */
  concealed?: boolean
}

/** The row's swatch shape per entry swatch: a line key, a dot, a ring, a square or an open square. */
export const SWATCH_MARK = {
  solid: 'line',
  dashed: 'line',
  dot: 'dot',
  ring: 'ring',
  bar: 'bar',
  hollow: 'hollow',
} as const satisfies Record<NonNullable<LegendEntry['swatch']>, ChartSeries<never>['mark']>

/** A legend entry as the flat series the row reads: legend-only, so its value is always absent. */
function asSeries(entry: LegendEntry, unavailable: string, format: Format): ChartSeries<never> {
  return {
    key: entry.key,
    label: entry.label,
    color: cssColor(legendColor(entry)),
    getValue: () => null,
    mark: SWATCH_MARK[entry.swatch ?? 'solid'],
    ...(entry.swatch === 'dashed' && { dash: 'dashed' as const }),
    ...(entry.failed === true && { note: unavailable }),
    ...(entry.value !== undefined &&
      entry.failed !== true && {
        legendValue: formatValue(entry.value, format) ?? '–',
      }),
  }
}

/**
 * The legend row of a chart or a data panel.
 *
 * @useWhen a chart or panel names its series and must read the same in the server HTML
 * @neverWhen a fake series would be added only to get an entry (pass an entry instead)
 *
 * @example
 * <Legend entries={[{ key: 'p95', label: 'p95', color: SERIES.p95, failed: true }]} />
 */
export function Legend({
  entries,
  hidden = empty,
  onToggle,
  onIsolate,
  onHighlight = none,
  concealed = false,
}: LegendProps): ReactElement | null {
  const t = useMessages(charts, common)
  const format = useFormat()
  const series = entries.map((e) => asSeries(e, t('common.unavailable'), format))
  return (
    <ChartLegend
      series={series}
      hidden={hidden}
      mode="auto"
      groups={false}
      toggle={onToggle !== undefined}
      onToggle={onToggle ?? none}
      {...(onIsolate !== undefined && { onIsolate })}
      onHighlight={onHighlight}
      concealed={concealed}
    />
  )
}
