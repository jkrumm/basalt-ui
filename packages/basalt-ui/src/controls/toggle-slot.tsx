/**
 * `toggleSlot(specs)`: the controls slot of segmented views and switches alone. `filterSlot` takes
 * specs as data, so it has to carry every input a spec could ask for, its popups and sheet included;
 * this slot imports the two it draws, so a static site's card does not load the rest.
 */
import { use } from 'react'
import type { ReactElement } from 'react'
import { useFormat } from '../core/format'
import type { ControlsSlot } from '../core/ports'
import type { FilterScope, FilterSpec } from './contract'
import { ControlFrame, ControlPresentationContext, ResetAll } from './control-frame'
import { optionsOf } from './option-text'
import type { RendererProps } from './renderers'
import { visibleOn } from './spec'
import { SegmentedPick, SwitchInput } from './toggle-inputs'

// oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>[]`: handles of different `T` share one list
type AnySpec = FilterSpec<any>

/** Each spec of the list, or `never` where its value is neither a string nor a boolean. */
type Toggleable<S> = {
  [K in keyof S]: S[K] extends FilterSpec<infer T, FilterScope>
    ? [T] extends [string] | [boolean]
      ? S[K]
      : never
    : S[K]
}

/** The specs `filterSlot` would draw as anything but these two inputs: a type cannot read `as`. */
function refuse(specs: readonly AnySpec[]): void {
  for (const { handle, as, label } of specs) {
    if (handle.kind === 'enum' && as === 'segmented') continue
    if (handle.kind === 'boolean' && (as === undefined || as === 'switch')) continue
    throw new Error(
      `toggleSlot draws an enum \`as: 'segmented'\` or a boolean switch; "${label}" is neither. Use filterSlot.`,
    )
  }
}

function ToggleInput({
  spec,
  value,
  onChange,
  size,
  className,
}: RendererProps<unknown>): ReactElement {
  const format = useFormat()
  if (spec.handle.kind === 'boolean')
    return <SwitchInput label={spec.label} value={value as boolean} onChange={onChange} />
  return (
    <SegmentedPick
      label={spec.label}
      options={optionsOf(spec, format)}
      value={value as string}
      onChange={onChange}
      size={size}
      className={className}
    />
  )
}

function ToggleView({ specs }: { specs: readonly AnySpec[] }): ReactElement {
  const presentation = use(ControlPresentationContext)
  return (
    <>
      {specs.map((s) => (
        <ControlFrame key={s.handle.key} spec={s} input={(props) => <ToggleInput {...props} />} />
      ))}
      {presentation === 'row' && specs.length > 1 && <ResetAll specs={specs} />}
    </>
  )
}

/**
 * The controls of segmented views and switches: an enum spec `as: 'segmented'` or a boolean spec,
 * drawn as `filterSlot` draws them, label, override cue and reset included. No other input, popup or
 * sheet enters the bundle. It does not fold: in a page bar with more than a line holds, use `filterSlot`. Any other
 * spec does not compile (a multi, number or range) or throws (another `as`, a typed string).
 *
 * @useWhen a card on a static site holds only segmented views and switches, where the island's JavaScript counts
 * @neverWhen any other input is in the slot, or the row has to fold on a phone: use `filterSlot`
 * @instead filterSlot
 *
 * @example
 * const metric = useLocalControl('votes', { key: 'metric', kind: 'enum', options: METRICS })
 * <ChartCard title="History" controls={toggleSlot([spec(metric, 'Metric', { as: 'segmented' })])} chart={…} />
 */
export function toggleSlot<
  Scope extends FilterScope,
  // oxlint-disable-next-line typescript/no-explicit-any -- as in `filterSlot`: handles of different `T` share one list
  const S extends readonly FilterSpec<any, Scope>[],
>(
  // oxlint-disable-next-line typescript/no-explicit-any -- as above; the intersection lets the specs name the scope
  specs: S & Toggleable<S> & readonly FilterSpec<any, Scope>[],
): ControlsSlot<Scope> & {
  /** The number of specs, typed as the list's length, so a card head can hold one or two. */
  readonly count: S['length']
  readonly handles: readonly { readonly key: string }[]
} {
  refuse(specs)
  return {
    kind: 'controls-slot',
    count: specs.length,
    handles: specs.map((s) => s.handle),
    render: (route) => {
      const visible = visibleOn(specs as readonly AnySpec[], route)
      return visible.length === 0 ? null : <ToggleView specs={visible} />
    },
  }
}
