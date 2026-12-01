/**
 * `useControl`: the one way app code reads a state handle. Every handle basalt hands out (a routed
 * field, a `persisted` store, a synced state or one of its fields, a table's state, a panel's width
 * store, a peek field) carries its hook as `useValue()`, a name the React Compiler recognises as a
 * hook. Reading through this free hook keeps a component compilable when the handle arrives as a
 * prop (`state={handle}`): the compiler sees a hook call with the handle as its argument, never a
 * hook method on a prop. `tests/compiler/handles.test.tsx` builds a fixture with the compiler on
 * and off and fails if a read freezes.
 */

/** Anything with a hook read: what `useControl` takes. */
export type ValueHandle<R> = { useValue(): R }

/**
 * Reads a state handle: `[value, set]` for a field, a stored value or a table's state, the whole
 * `{ value, set, status }` for a synced state. Call it where a hook may be called.
 *
 * @useWhen a component reads or writes a field, a `persisted` store, a synced state or any other handle basalt returns
 * @neverWhen the value lives in component state only (`useState`), or a part already takes the handle (`state={handle}`): pass it and let the part read
 * @instead defineControls
 *
 * @example
 * const [q, setQ] = useControl(list.field.q)
 * const { value, set, status } = useControl(prefs)
 */
export function useControl<R>(handle: ValueHandle<R>): R {
  return handle.useValue()
}
