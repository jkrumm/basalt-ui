import type { EngineSpec } from '../parts/cartesian-adapt'
import type { SeamProps } from './y-domain'

/** The engine spec with the y gutter a pane asks for; `compileCartesian` locks it as the left margin. */
export type GutteredSpec<D> = EngineSpec<D> & { yGutter?: number }

/**
 * `y.gutter`: a fixed y-axis width in px, so stacked panes put one x on one pixel column. It goes on
 * the spec as `yGutter`; `core/compile.ts` locks it as the left margin (the other sides stay
 * measured). It must hold the widest tick label: a wider label is clipped, never widened.
 */
export function yGutter<D>(spec: EngineSpec<D>, props: SeamProps<D>): EngineSpec<D> {
  const gutter = props.y?.gutter
  if (gutter === undefined || !Number.isFinite(gutter) || gutter < 0) return spec
  const next: GutteredSpec<D> = { ...spec, yGutter: gutter }
  return next
}
