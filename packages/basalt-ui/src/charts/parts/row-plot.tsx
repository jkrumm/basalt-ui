/** The box, the label axis and the plot of a row chart (`IntervalTrack`, `Strips`): the engine or its placeholder, and the keys over it. */
import { scaleLinear } from '@tanstack/charts/scales/linear'
import type { ChartBounds } from '@tanstack/charts/types/core'
import type { ComponentProps, CSSProperties, ReactElement, ReactNode } from 'react'
import type { BasaltProps } from '../../common/props'
import { useCoarsePointer } from '../../common/use-media-query'
import { mark } from '../../core/messages/mark'
import { useMessages } from '../../core/messages/use-messages'
import { HEIGHT_MIN } from '../box'
import type { CartesianDefinition } from '../core/compile'
import { engineFocusHandler, hostFocusProps } from '../focus'
import type { useFocusHandle } from '../focus'
import { ChartEngine, idPrefixOf } from '../host'
import type { ScenePoint } from '../host'
import { ChartPlaceholder, resolveChartState } from '../state'
import type { ChartState } from '../types'

/** The focus wrapper in a filled column: the height a legend row leaves, never more. */
const FILL_WRAP: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 0',
  minHeight: 0,
}

/** A filled box: a column, so a legend row and the plot share the parent's height. */
const FILL_STYLE: CSSProperties = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  height: '100%',
  minHeight: HEIGHT_MIN,
}

/** The y scale of a row chart: row labels at the row centres, with no axis line or tick marks. */
export const rowAxis = (
  total: number,
  centres: number[],
  labels: readonly string[],
  fontSize: number,
) => ({
  scale: scaleLinear().domain([total, 0]),
  axis: {
    line: false,
    ticks: {
      values: centres,
      format: (v: unknown): string => labels[centres.indexOf(Number(v))] ?? '',
      line: false,
      size: 0,
    },
    tickLabels: { fontSize, opacity: 1 },
  },
})

export function RowRoot(
  props: Pick<BasaltProps, 'className' | 'style'> & {
    kind: string
    fill: boolean
    renderer?: 'svg' | 'canvas'
    children: ReactNode
  },
): ReactElement {
  const { kind, fill, renderer, className, style } = props
  return (
    <div
      data-basalt-chart=""
      data-chart-kind={kind}
      {...(renderer !== undefined && { 'data-renderer': renderer })}
      {...(className !== undefined && { className })}
      style={fill ? { ...FILL_STYLE, ...style } : style}
    >
      {props.children}
    </div>
  )
}

/** The engine reports a layout only to a chart that asks for its plot size. */
const ignorePlot = (): void => {}

export function RowPlot<D>(props: {
  definition: CartesianDefinition
  label: string
  state: ChartState | undefined
  height: ComponentProps<typeof ChartPlaceholder>['height'] &
    ComponentProps<typeof ChartEngine>['height']
  chartId: string
  focus: ReturnType<typeof useFocusHandle<D>> | undefined
  /** The wrapper owns the keys: the item the key moves to. */
  onKey: (key: string, index: number | null) => number | null | undefined
  /** Extra live text beside the focus readout. */
  children?: ReactNode
  /** Told the plot's place in the box after every layout, px. */
  onFrame?: ((plot: ChartBounds) => void) | undefined
  /** The engine's focused datum too, where the part reads it beside the `focus`. */
  onHover?: ((datum: unknown) => void) | undefined
  /** A click, a tap or the engine's Enter, see `ChartEngine`. */
  onSelectDatum?: ((datum: unknown) => void) | undefined
  onPoints?: ((points: readonly ScenePoint[]) => void) | undefined
  /** A layer drawn over the plot, inside the chart box. */
  overlay?: ReactNode
}): ReactElement {
  const { definition, label, state, height, chartId, focus, onFrame, overlay } = props
  const t = useMessages(mark)
  const coarse = useCoarsePointer()
  const resolved = resolveChartState(state)
  const { onHover, onSelectDatum, onPoints } = props
  const focusDatum = engineFocusHandler(focus)
  const hover =
    onHover === undefined
      ? focusDatum
      : (datum: unknown): void => {
          onHover(datum)
          focusDatum?.(datum)
        }
  const engine =
    resolved === null ? (
      <ChartEngine
        definition={definition}
        ariaLabel={label}
        height={height}
        idPrefix={idPrefixOf(chartId)}
        coarse={coarse}
        onFocusDatum={hover}
        {...(onSelectDatum !== undefined && { onSelectDatum })}
        {...(onPoints !== undefined && { onPoints })}
        {...(onFrame !== undefined && { onFrame, onPlot: ignorePlot, overlay })}
      />
    ) : (
      <ChartPlaceholder state={state} height={height} ghost="grid" />
    )
  if (focus === undefined || resolved !== null) return engine
  return (
    <div
      {...hostFocusProps(focus, { label, role: t('mark.chartRole') }, props.onKey)}
      {...(height === 'fill' && { style: FILL_WRAP })}
    >
      {engine}
      {focus.live}
      {props.children}
    </div>
  )
}
