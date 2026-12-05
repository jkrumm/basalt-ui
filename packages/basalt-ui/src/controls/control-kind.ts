/**
 * `defineControlKind`: a control an app declares once and every control home draws from its spec.
 * The kind renders from the binding the home hands it, so it keeps the home's label, cue, reset and
 * URL state; `spec(handle, label, { as: kind })` accepts it only for a handle of its value type.
 * A declaration is a seam: `lint --stats` records each in the app's `.basalt/record.txt`; a use is free.
 */
import type { ReactNode } from 'react'
import type { ControlBinding, ControlKind, ControlKindContext } from './contract'

/**
 * Declares a control kind once: `render` draws the input from the home's binding and context (label,
 * size, width, options, clear). Pass the result as `as` in a spec of a handle of value `T`.
 *
 * A one-off control beside other specs in a filter list is a kind used once: `filterSlot.custom` is alone in its slot, so it cannot share a list.
 *
 * @useWhen a control no built-in form draws recurs in filter slots, a page bar or a card head (a swatch, a rating), or one sits in a filter list beside other specs
 * @neverWhen a built-in form draws it (`as: 'segmented'`, `'search'`, `'date-stepper'`)
 * @instead spec, filterSlot
 *
 * @example
 * export const swatch = defineControlKind<string>({ id: 'swatch', render: (bind, { label, options }) => <SwatchPicker {...bind} aria-label={label} options={options} /> })
 * filterSlot([spec(store.widget.chart.color, 'Color', { as: swatch })])
 */
export function defineControlKind<T>(kind: {
  /** A stable name for the kind: the `data-kind` it draws with. */
  id: string
  render(binding: ControlBinding<T>, context: ControlKindContext<T>): ReactNode
}): ControlKind<T> {
  return { kind: 'control-kind', id: kind.id, render: kind.render }
}
