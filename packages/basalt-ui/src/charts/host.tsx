/**
 * The bare engine mount — the ONLY module that imports `@tanstack/charts/react`
 * (a `no-restricted-imports` override in `/.oxlintrc.json`). It knows a compiled definition, a size and an accessible name, and
 * nothing about legends, placeholders or cards.
 *
 * The engine fills a CSS-owned {@link ChartBox} and measures it, so the box is final in the server
 * HTML and hydration only redraws the svg inside it (W10). The server svg is drawn for the server
 * frame (`useServerFrame`: `INITIAL_WIDTH`, or what a card leaves of it), and only the server pass
 * (the server render and the hydration render that must match it) hands the engine the height the
 * box resolves to in that frame, so the picture is the box's size rather than the engine's 640 x 320
 * scaled into it; in a box of another width the picture is parked out of sight ({@link parkedUnless}),
 * so nothing is ever scaled; once hydrated the engine measures the box again. Text is measured from
 * basalt's label widths on both sides ({@link measureChartText}), so the gutters agree.
 */
import { Chart } from '@tanstack/charts/react/tooltip'
import type { ChartProps } from '@tanstack/charts/react/tooltip'
import type { ChartBounds, ChartValue } from '@tanstack/charts/types/core'
import { renderChartSvg } from '@tanstack/charts/svg'
import { useEffect, useEffectEvent, useMemo, useRef, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import type { CartesianDefinition } from './core/compile'
import { lineAt } from './core/line-hit'
import type { LineHitPoint } from './core/line-hit'
import {
  drawnXAxisOf,
  measuredPlots,
  naturalLeftOf,
  plotSizesOf,
  readsPlot,
  recordPlots,
  watchPlotReads,
} from './core/plot-context'
import type { PlotSizes } from './core/plot-context'
import { boxHeightAt, ChartBox } from './box'
import { withBarDelays } from './parts/bar-arrival'
import type { ChartBoxHeight } from './box'
import { useServerFrame } from './sizing'
import type { ServerFrame } from './sizing'
import { measureChartText } from './text-measure'
import { isRich } from './core/rich-tooltip'
import { RichTooltipBody } from './tooltip-body'
import { mark } from '../core/messages/mark'
import { useText } from '../core/messages/use-text'

/** A drawn point of the scene: its place and the engine's datum for it. */
export type ScenePoint = { x: number; y: number; datum: unknown }

export type ChartEngineProps = {
  definition: CartesianDefinition
  ariaLabel: string
  /** The box height: the law when omitted, a number when fixed (see {@link ChartBoxHeight}). */
  height?: ChartBoxHeight
  /** The server frame, where the chart's caller states one; the enclosing frame otherwise. */
  frame?: ServerFrame
  /** Scopes the SVG resources (clip paths, gradients) — the chart's `useId`, sanitized. */
  idPrefix: string
  /** `touch-action: pan-y`: a vertical swipe across the chart still scrolls the page. */
  coarse: boolean
  /** The laid-out plot area of every pane after each layout, in px; fires only for a definition
   * whose `marks` read it (and once more for a read that comes after the measurement). */
  onPlot?: (sizes: PlotSizes) => void
  /** Told the left margin the chart's own tick labels need, px (not a locked one), after every layout. */
  onPlotLeft?: ((left: number) => void) | undefined
  /** The engine's focused point (pointer or arrow keys) as its datum; `null` when it leaves. */
  onFocusDatum?: ((datum: unknown) => void) | undefined
  /** A click, a tap or the engine's Enter: the datum of the point in reach, `null` for none. */
  onSelectDatum?: ((datum: unknown) => void) | undefined
  /** Told the drawn points after every layout, in the chart box's px: what a press on the box is on. */
  onPoints?: ((points: readonly ScenePoint[]) => void) | undefined
  /** Told the plot's place in the box after every layout, px. */
  onFrame?: ((plot: ChartBounds) => void) | undefined
  /**
   * The mark ids of the drawn lines and who to tell which one the pointer is on (`null`: none).
   * Told only of a change.
   */
  lineHover?: { lines: ReadonlySet<string>; onLine: (id: string | null) => void } | undefined
  /** A layer drawn over the plot, inside the chart box. */
  overlay?: ReactNode
  /** Told the size the chart was drawn at after every layout, as one value to compare. */
  onSize?: ((size: string) => void) | undefined
}

/** The engine props of a basalt definition (`CartesianDefinition`'s datum and value types). */
type EngineProps = ChartProps<unknown, ChartValue, number>

/** The chart's props, `onRender` typed for the scene it reads. */
type ChartCommon = Omit<EngineProps, 'onRender'> & {
  onRender?: (context: {
    scene: Parameters<NonNullable<EngineProps['onRender']>>[0]['scene']
  }) => void
}

/** `currentColor` is the axis ink. The font is the proportional sans with tabular figures (Wave 35
 * law: tabular in axis ticks, mono only for captions, times and code); `--basalt-chart-font` retunes
 * the face from outside. It is inherited by the svg; the engine measures text with the default
 * sans's label widths ({@link measureChartText}), not the computed face. */
const HOST_STYLE: CSSProperties = {
  // Overrides the host's own fallback height: the box decides, the engine measures it.
  height: '100%',
  color: 'var(--basalt-ink-faint)',
  fontFamily: 'var(--basalt-chart-font, var(--basalt-font-sans))',
  fontVariantNumeric: 'tabular-nums',
}
const COARSE_STYLE: CSSProperties = { ...HOST_STYLE, touchAction: 'pan-y' }

/** How near a line a pointer must be to be on it, px: a mouse, a finger. */
const LINE_REACH = 8
const LINE_REACH_COARSE = 16

/** Listens on the chart box and tells `lineHover` the line under the pointer. */
function useLineHover(
  hover: ChartEngineProps['lineHover'],
  coarse: boolean,
): {
  box: RefObject<HTMLDivElement | null>
  scene: RefObject<readonly LineHitPoint[]>
} {
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<readonly LineHitPoint[]>([])
  const on = useRef<string | null>(null)
  const tell = useEffectEvent((id: string | null) => {
    if (id === on.current) return
    on.current = id
    hover?.onLine(id)
  })
  const at = useEffectEvent((event: PointerEvent) => {
    const chart = box.current?.querySelector('.basalt-chart')
    if (!hover || !chart) return
    const rect = chart.getBoundingClientRect()
    const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
    tell(lineAt(scene.current, hover.lines, pointer, coarse ? LINE_REACH_COARSE : LINE_REACH))
  })
  const active = hover !== undefined
  useEffect(() => {
    const element = box.current
    if (!active || !element) return undefined
    const leave = (): void => tell(null)
    element.addEventListener('pointermove', at)
    element.addEventListener('pointerdown', at)
    element.addEventListener('pointerleave', leave)
    return () => {
      element.removeEventListener('pointermove', at)
      element.removeEventListener('pointerdown', at)
      element.removeEventListener('pointerleave', leave)
      leave()
    }
  }, [active])
  return { box, scene }
}

/** How far the box may be from the width the server drew for before the picture is parked, px. */
const DRAWN_SLACK = 2

/**
 * The server picture shows only in a box of the width it was drawn for: any other box would scale
 * the svg into itself, its tick labels with it, until the engine measures. The host is pushed off
 * the top of the box (`100cqw` is the box, its `.frame` being the container), which keeps the box,
 * the accessible name and the scroll size; upward overflow never scrolls. A picture whose frame
 * states no height (`width` omitted) is parked everywhere.
 */
function parkedUnless(width: number | undefined): CSSProperties {
  if (width === undefined) return { translate: '0 -100000px' }
  const off = `max(100cqw - ${width}px, ${width}px - 100cqw)`
  return { translate: `0 clamp(-100000px, (${DRAWN_SLACK}px - ${off}) * 100000, 0px)` }
}

const subscribeNever = (): (() => void) => () => {}
/** `true` on the server and through the hydration pass, `false` from the first client render on. */
const useServerPass = (): boolean =>
  useSyncExternalStore(
    subscribeNever,
    () => false,
    () => true,
  )

/** The engine's role description for a chart's root, in English, whatever the pack says. */
const ENGINE_ROLE = 'chart'

const quoted = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** The engine's svg with the app's role description: the server picture and every static draw take it. */
function localizedSvg(role: string): NonNullable<EngineProps['renderSvg']> {
  const next = `aria-roledescription="${quoted(role)}"`
  return (scene, options) =>
    withBarDelays(
      renderChartSvg(scene, options).replace(`aria-roledescription="${ENGINE_ROLE}"`, () => next),
    )
}

export function ChartEngine({
  definition,
  ariaLabel,
  height,
  idPrefix,
  coarse,
  onPlot,
  onPlotLeft,
  onFocusDatum,
  onSelectDatum,
  onPoints,
  onFrame,
  overlay,
  onSize,
  lineHover,
  frame: stated,
}: ChartEngineProps): ReactElement {
  const { box, scene } = useLineHover(lineHover, coarse)
  // The engine listens for clicks on the div around its svg, so a browser reads that div as a
  // pressable group with no name; presentational, it leaves the accessibility tree. No deps: the
  // engine owns the element, and setting an attribute it already has costs nothing.
  useEffect(() => {
    box.current?.querySelector('.ts-chart-surface')?.setAttribute('role', 'presentation')
  })
  useEffect(() => {
    if (!onPlot) return
    watchPlotReads(definition, () => {
      // A microtask: the read happens inside the engine's build, which may sit in a React render.
      queueMicrotask(() => {
        const sizes = measuredPlots(definition)
        if (sizes) onPlot(sizes)
      })
    })
    return () => watchPlotReads(definition, undefined)
  }, [definition, onPlot])
  // Stable, so the engine does not re-register its render hook on every chart render.
  const onRender = useMemo<ChartCommon['onRender']>(
    () =>
      (onPlot || onPoints) &&
      ((context) => {
        scene.current = context.scene.points
        onPoints?.(context.scene.points)
        if (!onPlot) return
        const sizes = plotSizesOf(context.scene)
        recordPlots(definition, sizes, drawnXAxisOf(context.scene))
        if (readsPlot(definition)) onPlot(sizes)
        const left = naturalLeftOf(context.scene)
        if (left !== undefined) onPlotLeft?.(left)
        onFrame?.(context.scene.chart)
        onSize?.(`${context.scene.width}x${context.scene.height}`)
      }),
    [onPlot, onPoints, onPlotLeft, onFrame, onSize, definition, scene],
  )
  const enclosing = useServerFrame()
  const frame = stated ?? enclosing
  const serverPass = useServerPass()
  const serverHeight = serverPass ? (boxHeightAt(height, frame.width) ?? frame.height) : undefined
  const role = useText(mark)('mark.chartRole')
  const renderSvg = useMemo(() => localizedSvg(role), [role])
  const props: ChartCommon = {
    definition,
    ariaLabel,
    initialWidth: frame.width,
    ...(serverHeight !== undefined && { height: serverHeight }),
    measureText: measureChartText,
    renderSvg,
    idPrefix,
    className: 'basalt-chart',
    ...(onRender && { onRender }),
    ...(onFocusDatum && {
      onFocusChange: (point: { datum: unknown } | null) => onFocusDatum(point?.datum ?? null),
    }),
    ...(onSelectDatum && {
      onSelect: (point: { datum: unknown } | null) => onSelectDatum(point?.datum ?? null),
    }),
    ...(isRich(definition) && { renderTooltipBody: richBody }),
    style: {
      ...(coarse ? COARSE_STYLE : HOST_STYLE),
      ...(serverPass && parkedUnless(serverHeight === undefined ? undefined : frame.width)),
    },
  }
  return (
    <ChartBox ref={box} height={height}>
      <Chart {...props} />
      {overlay}
    </ChartBox>
  )
}

/** A rich definition's tooltip body (`core/rich-tooltip.ts`): its rows with their change, status and reference. */
const richBody: NonNullable<EngineProps['renderTooltipBody']> = ({ content }) => (
  <RichTooltipBody content={content} />
)

/** The SVG resource id prefix a chart draws under when a caller names none. */
const DEFAULT_ID_PREFIX = 'chart'

/** Scopes the engine's SVG resource ids per chart instance (`useId` output carries colons). */
export const idPrefixOf = (id: string, prefix = DEFAULT_ID_PREFIX): string =>
  `basalt-${prefix}-${id.replaceAll(/[^\w-]/g, '')}`
