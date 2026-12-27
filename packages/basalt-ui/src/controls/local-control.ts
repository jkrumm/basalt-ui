import { useState } from 'react'
import { LIST_DEFAULT, sameValue } from '../core/external-field'
import type { ControlHandle } from '../core/ports'
import type { RangeValue } from './option-text'

/**
 * A value that lives as long as the component that owns it (a dialog's draft, a popover's choice),
 * shaped like a handle: `FormField control=` reads it and a control binds to it, so no `persisted`
 * store or router field is needed for state nothing else reads.
 */
export type LocalControl<T> = {
  useValue(): readonly [T, (next: T) => void]
  /** False once the value differs from the one it started with: `FormField` shows its dot. */
  readonly isDefault: boolean
}

/**
 * What a local value needs to stand as a card's control: the identity and the kind a `filter` is drawn
 * from, as `externalField` takes them.
 */
export type LocalFieldOptions<T> = {
  /** Stable identity of the control within its slot (`ControlHandle.key`). */
  key: string
  kind: ControlHandle<T>['kind']
  options?: ControlHandle<T>['options']
}

/**
 * A local value as a widget-scoped `ControlHandle`: `filter(handle, label)` makes a spec a card's
 * `controls` slot takes (`ChartCard`, `StatCard`, `DataPanel`). It has no lane and `clear()` writes
 * the starting value back.
 */
export type LocalField<T> = ControlHandle<T> & { readonly scope: 'widget' }

/** Arrays by their members, ranges by their parts. */
function same(a: unknown, b: unknown): boolean {
  if (sameValue(a, b)) return true
  if (!isRange(a) || !isRange(b)) return false
  return a.preset === b.preset && a.from === b.from && a.to === b.to
}

function isRange(value: unknown): value is RangeValue {
  return typeof value === 'object' && value !== null && 'preset' in value
}

/**
 * The handle of a value that lives in the calling component: it starts at `initial`, resets when the
 * component unmounts (a closed dialog) and is shared with nothing. Call it where a hook may be
 * called and pass the result to `FormField control=`.
 *
 * Given `{ key, kind }` it is a card's own control instead: a window or a mode that only that card
 * reads, drawn through `filters([filter(handle, 'Window')])` in the card's `controls`.
 *
 * @useWhen a control's value lives as long as one dialog, sheet, popover or card and nothing outside it reads it
 * @neverWhen the value should survive a reload (use `persisted`), appear in a shared link (use a router field) or is another store's (use `externalField`)
 * @instead externalField
 *
 * @example
 * const view = useLocalControl<'list' | 'grid'>('list')
 * <FormField label="Layout" control={view}>{(bind) => <Segmented {...bind} options={LAYOUTS} />}</FormField>
 *
 * @example
 * const window = useLocalControl('24h', { key: 'window', kind: 'enum', options: WINDOWS })
 * <ChartCard title="Throughput" controls={filters([filter(window, 'Window', { as: 'segmented' })])} chart={…} />
 */
export function useLocalControl<T>(initial: T | (() => T)): LocalControl<T>
export function useLocalControl<T>(
  initial: T | (() => T),
  field: LocalFieldOptions<T>,
): LocalField<T>
export function useLocalControl<T>(
  initial: T | (() => T),
  field?: LocalFieldOptions<T>,
): LocalControl<T> | LocalField<T> {
  const [start] = useState(initial)
  const [value, set] = useState(start)
  const control = {
    useValue: () => [value, set] as const,
    isDefault: same(value, start),
  }
  if (field === undefined) return control
  const source = { source: 'own', inherited: undefined } as const
  const widget: LocalField<T> & { [LIST_DEFAULT]: T } = {
    key: field.key,
    kind: field.kind,
    ...(field.options === undefined ? {} : { options: field.options }),
    scope: 'widget',
    // Read by the census: a list default is one an emptied multi is off.
    [LIST_DEFAULT]: start,
    useValue: () => [value, set],
    useSource: () => source,
    clear: () => set(start),
    isDefault: control.isDefault,
  }
  return widget
}
