/**
 * `ControlView`: the one place a bound control of any kind is drawn. `ControlFrame` owns the label
 * and the override cue, `KindRenderer` the input of the handle's kind, so a page author who writes
 * `filter(...)` cannot leave the cue out. A control that overrides its global shows a neutral `Local`
 * chip (text, never color alone) titled `Overrides global: <value>`, and a reset that unsets the
 * override.
 *
 * The presentation (`pill`, `row`, `inline`) comes from the home through context; with no home it is
 * `pill`, the presentation of a `FilterSet` outside any `ControlHome`. There is no `variant` prop.
 */
import type { ReactElement } from 'react'
import type { FilterSpec } from './contract'
import { ControlFrame } from './control-frame'
import { KindRenderer } from './renderers'

export type ControlViewProps = {
  // oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>`: a list of specs of different `T` is mapped to views
  spec: FilterSpec<any>
  /** Layout only (`w-full`, `ml-auto`). */
  className?: string
}

/**
 * One bound control, drawn from its `filter`: the label (visible in every presentation, so a select at
 * a generic default such as `All` still says what it filters), the input of the handle's kind and, when a
 * widget overrides its global, the cue and the reset. The cue is a neutral `Local` chip (text, never
 * color alone) titled `Overrides global: <value>`, with `Use global` on a row and `Reset <label> to
 * global` elsewhere. The presentation comes from the home; there is no `variant` prop.
 *
 * @useWhen a home draws one `FilterSpec` and must show when a card overrides its global
 * @neverWhen you are laying out a page: put a `filter` in a `filters` and let the home render it
 * @instead filters
 *
 * @example
 * <ControlView spec={filter(overview.widget.latency.range, 'Range')} />
 */
export function ControlView({ spec, className }: ControlViewProps): ReactElement {
  return (
    <ControlFrame
      spec={spec}
      className={className}
      input={(props) => <KindRenderer {...props} />}
    />
  )
}
