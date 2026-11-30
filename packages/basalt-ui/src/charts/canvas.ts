/**
 * The canvas path of a chart (reach-canvas): the marks that are one scene node per datum (dots, bar
 * bodies, a custom series' marks) paint on the engine's canvas mark renderer once a chart draws more
 * of them than {@link CANVAS_FROM}, or when the page forces it (`renderer: 'canvas'`). Only paint
 * moves: the engine keeps its SVG host, so the axes, the labels, the focused datum's mark, the cursor,
 * the keyboard, the tooltip and the accessible tree are the same on both paths.
 *
 * The painter (`@tanstack/charts/canvas`, about 8 KB gzip) loads by dynamic import the first time a
 * chart asks for it: the server, the hydration pass and every chart under the threshold draw SVG, so
 * an app with no dense chart ships none of it. Paints are resolved through the token read
 * (`useResolvedTokens`), whose snapshot changes with the scheme and the accent, so a switch of
 * either repaints: the engine's own observer watches `data-theme` and not `data-accent`.
 */
import type {
  ChartMark,
  ChartMarkRenderer,
  MarkScene,
  SceneNode,
} from '@tanstack/charts/types/core'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { resolvedTokensSnapshot, subscribeResolvedTokens } from '../core/resolved-tokens'
import type { ResolvedTokens } from '../core/resolved-tokens'

/**
 * Above this many one-node marks a chart paints them on a canvas (`renderer: 'auto'`). Measured on
 * the perf lane (`tests/quality/frames/chart-frames.test.ts`, the numbers in `cartesian-chart-guide.md`).
 */
export const CANVAS_FROM = 2000

/** The page's choice: `auto` decides from the mark count, the other two force a path. */
export type ChartRenderer = 'auto' | 'svg' | 'canvas'

/** What a chart on the canvas path paints with: the engine's renderer and the token read. */
export type CanvasPaint = { renderer: ChartMarkRenderer; tokens: ResolvedTokens }

let painter: ChartMarkRenderer | undefined
let loading: Promise<void> | undefined
const waiting = new Set<() => void>()

/** Whether this document can paint a 2D canvas at all (happy-dom and some headless hosts cannot). */
let canvasWorks: boolean | undefined
function canPaint(): boolean {
  if (canvasWorks !== undefined) return canvasWorks
  try {
    canvasWorks = document.createElement('canvas').getContext('2d') !== null
  } catch {
    canvasWorks = false
  }
  return canvasWorks
}

function load(): void {
  if (painter !== undefined || loading !== undefined || !canPaint()) return
  loading = (async () => {
    try {
      painter = (await import('@tanstack/charts/canvas')).canvasChartRenderer
      for (const notify of waiting) notify()
    } catch {
      // The chunk failed to load: the chart keeps drawing SVG, and a later chart may try again.
      loading = undefined
    }
  })()
}

const subscribePainter = (onChange: () => void): (() => void) => {
  waiting.add(onChange)
  return () => waiting.delete(onChange)
}
const painterNow = (): ChartMarkRenderer | undefined => painter
const noPainter = (): undefined => undefined
const subscribeNone = (): (() => void) => () => {}
const noTokens = (): null => null

/** Whether a chart of `count` one-node marks takes the canvas path under `choice`. */
export function wantsCanvas(choice: ChartRenderer, count: number): boolean {
  return choice === 'canvas' || (choice === 'auto' && count > CANVAS_FROM)
}

/**
 * The canvas paint of a chart that asks for it, once the painter has loaded and the tokens resolve;
 * `undefined` on the server, through hydration, while the painter loads, where no 2D canvas exists
 * and for a chart that does not ask. A chart that asks re-renders when the scheme or the accent
 * changes; one that does not never subscribes.
 */
export function useCanvasPaint(wanted: boolean): CanvasPaint | undefined {
  const renderer = useSyncExternalStore(subscribePainter, painterNow, noPainter)
  const tokens = useSyncExternalStore(
    wanted ? subscribeResolvedTokens : subscribeNone,
    wanted ? resolvedTokensSnapshot : noTokens,
    noTokens,
  )
  useEffect(() => {
    if (wanted) load()
  }, [wanted])
  // One object while the renderer and the tokens hold: the chart's marks and definition key on it.
  return useMemo(
    () => (!wanted || renderer === undefined || tokens === null ? undefined : { renderer, tokens }),
    [wanted, renderer, tokens],
  )
}

const isPaint = (v: unknown): v is string =>
  typeof v === 'string' && v !== 'none' && v !== 'transparent' && !v.startsWith('url(')

/** A scene node with its paints resolved: the canvas reads a computed color, never a token. */
function resolveNode(node: SceneNode, tokens: ResolvedTokens): SceneNode {
  const style = node.style
  const resolved =
    style === undefined
      ? undefined
      : {
          ...style,
          ...(isPaint(style.fill) && { fill: tokens.resolve(style.fill) }),
          ...(isPaint(style.stroke) && { stroke: tokens.resolve(style.stroke) }),
        }
  const own = resolved === undefined ? node : { ...node, style: resolved }
  return own.kind === 'group'
    ? { ...own, children: own.children.map((c) => resolveNode(c, tokens)) }
    : own
}

// oxlint-disable-next-line typescript/no-explicit-any -- a scene of any mark: the wrapper reads only its nodes
function onScene<S extends MarkScene<any, any, any>>(scene: S, paint: CanvasPaint): S {
  return {
    ...scene,
    nodes: scene.nodes.map((node) => ({
      ...resolveNode(node, paint.tokens),
      renderer: paint.renderer,
    })),
  }
}

// oxlint-disable-next-line typescript/no-explicit-any -- any engine mark, whatever its datum and scales: the wrapper reads only its scene
type AnyMark = ChartMark<any, any, any, any, any, any, any>

/**
 * `mark` painted on the canvas: every scene node it renders takes the canvas renderer (the engine
 * groups adjacent canvas nodes into one layer, in mark order) and its paints resolved. Its points,
 * states and focus guides are untouched, so hover and focus read it as before.
 */
export function onCanvas<M extends AnyMark>(mark: M, paint: CanvasPaint): M {
  return {
    ...mark,
    renderer: paint.renderer,
    initialize: (context: Parameters<M['initialize']>[0]) => {
      const initialized = mark.initialize(context)
      const { render, resolveLayout } = initialized
      return {
        ...initialized,
        render: (ctx: Parameters<typeof render>[0]) => onScene(render(ctx), paint),
        ...(resolveLayout !== undefined && {
          resolveLayout: (ctx: Parameters<typeof resolveLayout>[0]) => {
            const resolved = resolveLayout(ctx)
            return {
              ...resolved,
              render: (r: Parameters<typeof resolved.render>[0]) =>
                onScene(resolved.render(r), paint),
            }
          },
        }),
      }
    },
  } as M
}
