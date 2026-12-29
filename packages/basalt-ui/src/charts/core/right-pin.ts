/**
 * What basalt changes about the crosshair the engine built: a lone y axis on the right
 * (`y.side: 'right'`) needs the y value label beside its ticks, not left of the plot, and a bar below
 * zero needs the label to read its own end.
 */
import type { crosshair } from '@tanstack/charts/crosshair'
import type { ChartValue } from '@tanstack/charts/types/core'
import { measureChartText } from '../text-measure'

type Mark = ReturnType<typeof crosshair>
type Initialized = ReturnType<Mark['initialize']>
type Rendered = ReturnType<Initialized['render']>
type FocusGuide = NonNullable<Rendered['focusGuides']>[number]
type GuideNode = NonNullable<ReturnType<FocusGuide['resolve']>>
type ResolveContext = Parameters<FocusGuide['resolve']>[0]

/** The air the label keeps from the surface's right edge, px: the engine's own clamp. */
const EDGE_INSET = 2
/** Two heights this close are one, px. */
const SAME_PX = 0.5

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

/** `mark` with every focus guide's `resolve` replaced by `wrap` of it. */
function wrapResolve(
  mark: Mark,
  wrap: (resolve: FocusGuide['resolve']) => FocusGuide['resolve'],
): Mark {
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
            focusGuides: focusGuides.map((guide) => ({ ...guide, resolve: wrap(guide.resolve) })),
          }
        },
      }
    },
  }
}

/** `mark` as built, or with its y label on the right side of the plot. */
export function yPinOn(right: boolean, mark: Mark): Mark {
  if (!right) return mark
  return wrapResolve(mark, (resolve) => (context) => {
    const node = resolve(context)
    return node === undefined ? undefined : pinRight(node, context.guide)
  })
}

/**
 * The engine reads an interval's y chip off its `y2` end. A stacked bar below zero ends at `y1`
 * (its `y2` is the baseline or the segment above), so the chip would read `0` at the bar's foot.
 * Where the focused point stands on `y1` and not on `y2` (or on both, below zero), the chip reads `y1`.
 */
export function atOwnEnd(context: ResolveContext): ResolveContext {
  const { focus, guide } = context
  const point = focus?.primary
  if (!focus || point?.yInterval !== 'difference' || point.y1Value === undefined) return context
  const stands = (v: ChartValue | undefined): boolean => {
    const at = v === undefined ? undefined : guide.projectY?.(v)
    return at !== undefined && Math.abs(at - point.y) < SAME_PX
  }
  if (!stands(point.y1Value)) return context
  // A bar under a px tall stands on both ends: only one below zero has its value at `y1`.
  if (stands(point.y2Value) && !(Number(point.yValue) < 0)) return context
  return { ...context, focus: { ...focus, primary: { ...point, y2Value: point.y1Value } } }
}

/**
 * `mark` with no y chip and no y rule over a stacked column: the chip would print where one segment ends,
 * unnamed (the tooltip names each). A column of zeros keeps both, its `0` naming every segment.
 */
export function yChipOfColumn(stacked: boolean, mark: Mark): Mark {
  if (!stacked) return mark
  return wrapResolve(mark, (resolve) => (context) => {
    const zero = context.focus?.group.every((point) => Number(point.yValue) === 0) ?? true
    if (zero) return resolve(context)
    const { y: _y, ...guide } = context.guide
    return resolve({ ...context, guide })
  })
}

/** `mark` with no y chip and no y rule where only an unpainted anchor holds the focus: it has no value. */
export function yChipOfDrawn(mark: Mark): Mark {
  return wrapResolve(mark, (resolve) => (context) => {
    if (context.focus?.primary?.markId !== SLOT_ANCHOR) return resolve(context)
    const { y: _y, ...guide } = context.guide
    return resolve({ ...context, guide })
  })
}

/** The mark id of a slot axis' anchor points (`slotFocus`). */
export const SLOT_ANCHOR = 'basalt-slot-anchor'

/** `mark` with its y chip reading the value at the height it stands at. */
export function yChipAtPoint(mark: Mark): Mark {
  return wrapResolve(mark, (resolve) => (context) => resolve(atOwnEnd(context)))
}
