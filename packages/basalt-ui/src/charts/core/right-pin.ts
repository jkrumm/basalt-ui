/**
 * The engine draws the crosshair's y value label left of the plot only. A lone y axis on the right
 * (`y.side: 'right'`) needs it beside its ticks, so this mark moves the label the engine built.
 */
import type { crosshair } from '@tanstack/charts/crosshair'
import { measureChartText } from '../text-measure'

type Mark = ReturnType<typeof crosshair>
type Initialized = ReturnType<Mark['initialize']>
type Rendered = ReturnType<Initialized['render']>
type FocusGuide = NonNullable<Rendered['focusGuides']>[number]
type GuideNode = NonNullable<ReturnType<FocusGuide['resolve']>>
type ResolveContext = Parameters<FocusGuide['resolve']>[0]

/** The air the label keeps from the surface's right edge, px: the engine's own clamp. */
const EDGE_INSET = 2

/** The y value label (and its halo) of a resolved guide, moved right of the plot, inside the surface. */
export function pinRight(node: GuideNode, guide: ResolveContext['guide']): GuideNode {
  if (node.kind !== 'group') return node
  const offset = guide.y?.label?.offset ?? 0
  return {
    ...node,
    children: node.children.map((child) => {
      if (child.kind !== 'label' || !child.key.includes(':y-label')) return child
      const { width } = measureChartText(child.text, {
        fontSize: child.fontSize ?? 0,
        fontScale: 1,
        fontWeight: child.fontWeight,
        anchor: 'start',
      } as Parameters<typeof measureChartText>[1])
      const edge = guide.surface.x + guide.surface.width - EDGE_INSET - width
      const x = Math.min(guide.chart.x + guide.chart.width + offset, edge)
      return { ...child, x, anchor: 'start' as const }
    }),
  }
}

/** `mark` as built, or with its y label on the right side of the plot. */
export function yPinOn(right: boolean, mark: Mark): Mark {
  if (!right) return mark
  return {
    ...mark,
    initialize: (context) => {
      const initialized = mark.initialize(context)
      return {
        ...initialized,
        render: (renderContext) => {
          const rendered = initialized.render(renderContext)
          const { focusGuides } = rendered
          if (focusGuides === undefined) return rendered
          return {
            ...rendered,
            focusGuides: focusGuides.map((guide) => ({
              ...guide,
              resolve: (resolveContext) => {
                const node = guide.resolve(resolveContext)
                return node === undefined ? undefined : pinRight(node, resolveContext.guide)
              },
            })),
          }
        },
      }
    },
  }
}
