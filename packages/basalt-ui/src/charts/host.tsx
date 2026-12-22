/**
 * The bare engine mount — the ONLY module that imports `@tanstack/charts/react`
 * (a `no-restricted-imports` override in `/.oxlintrc.json`). It knows a compiled definition, a size and an accessible name, and
 * nothing about legends, placeholders or cards (`docs/V2-SPEC.md` § 9.2).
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
import { Chart, RendererChart } from '@tanstack/charts/react/tooltip'
import type { ChartProps, RendererChartProps } from '@tanstack/charts/react/tooltip'
import type { ChartValue } from '@tanstack/charts/types/core'
import { renderChartSvg } from '@tanstack/charts/svg'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import type { CartesianDefinition } from './core/compile'
import {
  measuredPlots,
  plotLeftOf,
  plotSizesOf,
  readsPlot,
  recordPlots,
  watchPlotReads,
} from './core/plot-context'
import type { PlotSizes } from './core/plot-context'
import { boxHeightAt, ChartBox } from './box'
import type { ChartBoxHeight } from './box'
import { useServerFrame } from './sizing'
import type { ServerFrame } from './sizing'
import { inStillSubtree } from '../common/motion-still'
import { measureChartText } from './text-measure'
import { isRich } from './core/rich-tooltip'
import { RichTooltipBody } from './tooltip-body'
import { mark } from '../core/messages/mark'
import { useText } from '../core/messages/use-text'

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
  /**
   * A mark of the definition times its own arrival (`motion` on the mark): the chart draws through the
   * engine's motion renderer, which loads on first use and is no part of any other chart's bundle.
   * Until it has loaded the box stays empty, so the final picture never shows before the enter.
   */
  enters?: boolean
  /** The laid-out plot area of every pane after each layout, in px; fires only for a definition
   * whose `marks` read it (and once more for a read that comes after the measurement). */
  onPlot?: (sizes: PlotSizes) => void
  /** Told where the plot starts from the chart's left edge (the y axis' margin), px, after every layout. */
  onPlotLeft?: ((left: number) => void) | undefined
  /** The engine's focused point (pointer or arrow keys) as its datum; `null` when it leaves. */
  onFocusDatum?: ((datum: unknown) => void) | undefined
}

/** The engine props of a basalt definition (`CartesianDefinition`'s datum and value types). */
type EngineProps = ChartProps<unknown, ChartValue, number>

type MotionRenderer = RendererChartProps<unknown, ChartValue, number>['renderer']

/** What the static and the motion chart take alike: `onRender` reads the scene only. */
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

/** The engine's motion renderer, loaded once, when a chart times its own arrival; `null` until then. */
function useMotionRenderer(wanted: boolean): MotionRenderer | null {
  const [renderer, setRenderer] = useState<MotionRenderer | null>(null)
  useEffect(() => {
    if (!wanted || renderer !== null) return
    let live = true
    void import('@tanstack/charts/motion').then(({ motion }) => {
      if (live) setRenderer(motion<unknown, ChartValue, number>())
    })
    return () => {
      live = false
    }
  }, [wanted, renderer])
  return renderer
}

const subscribeNever = (): (() => void) => () => {}
/** Tells when the app sets or lifts `data-motion` anywhere in the document. */
function subscribeStill(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { subtree: true, attributeFilter: ['data-motion'] })
  return () => observer.disconnect()
}
/**
 * Whether the app stilled the subtree this chart sits in. The engine's motion renderer reads only the
 * media query, so a stilled chart is drawn by the static one. Watches only for a chart that `enters`.
 */
function useStillBox(box: HTMLElement | null, enters: boolean): boolean {
  return useSyncExternalStore(
    enters ? subscribeStill : subscribeNever,
    () => inStillSubtree(box),
    () => false,
  )
}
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
    renderChartSvg(scene, options).replace(`aria-roledescription="${ENGINE_ROLE}"`, () => next)
}

/**
 * A motion chart draws its svg again on every frame, and each draw writes the engine's English role
 * description: the root keeps the app's words, put back whenever the engine writes its own.
 */
function useRoleOnRoot(box: HTMLElement | null, role: string): void {
  useEffect(() => {
    if (box === null) return
    const put = (): void => {
      for (const root of box.querySelectorAll('.ts-chart')) {
        if (root.getAttribute('aria-roledescription') !== role) {
          root.setAttribute('aria-roledescription', role)
        }
      }
    }
    put()
    const observer = new MutationObserver(put)
    observer.observe(box, {
      subtree: true,
      childList: true,
      attributeFilter: ['aria-roledescription'],
    })
    return () => observer.disconnect()
  }, [box, role])
}

export function ChartEngine({
  definition,
  ariaLabel,
  height,
  idPrefix,
  coarse,
  enters = false,
  onPlot,
  onPlotLeft,
  onFocusDatum,
  frame: stated,
}: ChartEngineProps): ReactElement {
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
      onPlot &&
      ((context) => {
        const sizes = plotSizesOf(context.scene)
        recordPlots(definition, sizes)
        if (readsPlot(definition)) onPlot(sizes)
        const left = plotLeftOf(context.scene)
        if (left !== undefined) onPlotLeft?.(left)
      }),
    [onPlot, onPlotLeft, definition],
  )
  const enclosing = useServerFrame()
  const frame = stated ?? enclosing
  const serverPass = useServerPass()
  const serverHeight = serverPass ? (boxHeightAt(height, frame.width) ?? frame.height) : undefined
  // The server and the hydration pass draw the final picture; the client takes the motion renderer,
  // once the box is mounted and unless the app stilled it.
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const still = useStillBox(box, enters)
  const animates = enters && !serverPass && !still
  const motionRenderer = useMotionRenderer(animates && box !== null)
  const role = useText(mark)('mark.chartRole')
  const renderSvg = useMemo(() => localizedSvg(role), [role])
  useRoleOnRoot(box, role)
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
    ...(isRich(definition) && { renderTooltipBody: richBody }),
    style: {
      ...(coarse ? COARSE_STYLE : HOST_STYLE),
      ...(serverPass && parkedUnless(serverHeight === undefined ? undefined : frame.width)),
    },
  }
  return (
    <ChartBox height={height} ref={setBox}>
      {animates ? (
        motionRenderer !== null && <RendererChart {...props} renderer={motionRenderer} />
      ) : (
        <Chart {...props} />
      )}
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
