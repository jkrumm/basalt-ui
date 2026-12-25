/**
 * The spec rewrites `CartesianChart` runs before it compiles (`docs/v3/concepts/charts-cards-kanban.md`
 * § 3, "Consumer seams"): `y.domain` in its object or function form, then `y.gutter`. Every other seam
 * is carried by `toEngineSpec` or a kind. A spec neither has work for comes back as the same object.
 */
import type { EngineSpec } from './parts/cartesian-adapt'
import { yDomain } from './seams/y-domain'
import type { SeamProps } from './seams/y-domain'
import { yGutter } from './seams/y-gutter'

export type { SeamProps } from './seams/y-domain'

export function applySeams<D>(spec: EngineSpec<D>, props: SeamProps<D>): EngineSpec<D> {
  return yGutter(yDomain(spec, props), props)
}
