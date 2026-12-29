/**
 * A bar that arrives on the app's own clock (`Series.enterDelay`): its rect wears a CSS animation and
 * a delay, so the arrival holds through every later draw of the chart and no script times it.
 */
import type { ChartMark, MarkScene, SceneNode } from '@tanstack/charts'
import classes from '../chart-box.module.css'

/** The delay of one rect, `undefined` for a bar that is there at once. */
type DelayOfDatum = (datum: unknown) => number | undefined

/** The class a rect with a delay wears: the grow animation, and the delay `withBarDelays` makes a style. */
function arrivalClass(delay: number, down: boolean): string {
  const grow = down ? `${classes.arrive} ${classes.arriveDown}` : classes.arrive
  return `${grow} basalt-at-${delay}ms`
}

/** The engine's scene nodes carry a class and no style, so the delay leaves the markup as a class token and is written back as a style here. */
export const withBarDelays = (svg: string): string =>
  svg.replace(/ basalt-at-([\d.]+)ms"/g, '" style="animation-delay:$1ms"')

function timed(node: SceneNode, delayOf: DelayOfDatum): SceneNode {
  if (node.kind === 'group')
    return { ...node, children: node.children.map((child) => timed(child, delayOf)) }
  if (node.kind !== 'rect') return node
  const point = node.interaction && 'point' in node.interaction ? node.interaction.point : undefined
  const delay = point === undefined ? undefined : delayOf(point.datum)
  if (delay === undefined || !Number.isFinite(delay) || delay < 0) return node
  // A bar below the baseline grows downward.
  return { ...node, className: arrivalClass(delay, Number(point?.yValue) < 0) }
}

// oxlint-disable-next-line typescript/no-explicit-any -- any engine mark, whatever its datum and scales: the wrapper reads only its scene
type AnyMark = ChartMark<any, any, any, any, any, any, any>

/** `mark` with each rect timed by its own datum. Wrap it before `decorative`, which drops the points. */
export function arriving<M extends AnyMark>(mark: M, delayOf: DelayOfDatum): M {
  return onNodes(mark, (node) => timed(node, delayOf))
}

/** The engine puts a rect's point in its middle: a bar's stands at its value's end, as a band bar's does. */
function ended(node: SceneNode): SceneNode {
  if (node.kind === 'group') return { ...node, children: node.children.map(ended) }
  if (node.kind !== 'rect' || !node.interaction || !('point' in node.interaction)) return node
  const { point } = node.interaction
  if (point === undefined) return node
  const inset = node.inset ?? 0
  const y = Number(point.yValue) < 0 ? node.y + node.height + inset : node.y - inset
  return { ...node, interaction: { ...node.interaction, point: { ...point, y } } }
}

/** `mark` (engine rects) with each point at its bar's end: the y chip and a ring read the value there. */
export function pointedAtEnd<M extends AnyMark>(mark: M): M {
  return onNodes(mark, ended)
}

function onNodes<M extends AnyMark>(mark: M, onNode: (node: SceneNode) => SceneNode): M {
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  const onScene = <S extends MarkScene<any, any, any>>(scene: S): S => ({
    ...scene,
    nodes: scene.nodes.map(onNode),
  })
  return {
    ...mark,
    initialize: (context: Parameters<M['initialize']>[0]) => {
      const initialized = mark.initialize(context)
      const { render, resolveLayout } = initialized
      return {
        ...initialized,
        render: (ctx: Parameters<typeof render>[0]) => onScene(render(ctx)),
        ...(resolveLayout !== undefined && {
          resolveLayout: (ctx: Parameters<typeof resolveLayout>[0]) => {
            const resolved = resolveLayout(ctx)
            return {
              ...resolved,
              render: (r: Parameters<typeof resolved.render>[0]) => onScene(resolved.render(r)),
            }
          },
        }),
      }
    },
  } as M
}
