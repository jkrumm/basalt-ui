import { useState } from 'react'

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
 * The handle of a value that lives in the calling component: it starts at `initial`, resets when the
 * component unmounts (a closed dialog) and is shared with nothing. Call it where a hook may be
 * called and pass the result to `FormField control=`.
 *
 * @useWhen a control's value lives as long as one dialog, sheet or popover and nothing outside it reads it
 * @neverWhen the value should survive a reload (use `persisted`), appear in a shared link (use a router field) or is another store's (use `externalField`)
 * @instead externalField
 *
 * @example
 * const view = useLocalControl<'list' | 'grid'>('list')
 * <FormField label="Layout" control={view}>{(bind) => <Segmented {...bind} options={LAYOUTS} />}</FormField>
 */
export function useLocalControl<T>(initial: T | (() => T)): LocalControl<T> {
  const [start] = useState(initial)
  const [value, set] = useState(start)
  return {
    useValue: () => [value, set],
    isDefault: Object.is(value, start),
  }
}
