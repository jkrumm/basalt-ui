import type { EngineSpec } from '../parts/cartesian-adapt'
import type { SeamProps } from './y-domain'

/** The engine spec with the y gutters a pane asks for; `compileCartesian` locks them as margins. */
export type GutteredSpec<D> = EngineSpec<D> & { yGutter?: number; yGutterEnd?: number }

const fixed = (px: number | undefined): px is number =>
  px !== undefined && Number.isFinite(px) && px >= 0

/**
 * `y.gutter` and `y.gutterEnd`: fixed margins in px left and right of the plot, so parts stacked on
 * one x put it on one pixel column. They go on the spec as `yGutter` and `yGutterEnd`;
 * `core/compile.ts` locks them as margins (the other sides stay measured). The left one must hold the
 * widest tick label: a wider label is clipped, never widened.
 */
export function yGutter<D>(spec: EngineSpec<D>, props: SeamProps<D>): EngineSpec<D> {
  const { gutter, gutterEnd } = props.y ?? {}
  if (!fixed(gutter) && !fixed(gutterEnd)) return spec
  const next: GutteredSpec<D> = {
    ...spec,
    ...(fixed(gutter) && { yGutter: gutter }),
    ...(fixed(gutterEnd) && { yGutterEnd: gutterEnd }),
  }
  return next
}
