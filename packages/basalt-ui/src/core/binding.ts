/**
 * The one builder of a `ControlBinding`: every control home (`FormField`, a kind renderer, a declared
 * kind, `filterSlot.custom`) hands its control what this returns, so a home cannot forget the name,
 * the blur or the invalid state.
 */
import type { ReactNode } from 'react'
import type { ControlBinding } from './ports'

/** The binding a field hands its control; a key the field has nothing for stays absent. */
export function bindingOf<T>(
  value: T,
  set: (next: T) => void,
  {
    blur,
    required,
    label,
    labelledBy,
    invalid,
    disabled,
  }: {
    blur?: (() => void) | undefined
    required?: boolean | undefined
    invalid?: boolean | undefined
    disabled?: boolean | undefined
    // A text label names the control itself; an element one is named by the id that holds it.
  } & ({ label: string; labelledBy?: string } | { label: ReactNode; labelledBy: string }),
): ControlBinding<T> {
  const state = {
    ...(blur !== undefined && { onBlur: blur }),
    ...(required === true && { required: true as const }),
    ...(typeof label === 'string' ? { 'aria-label': label } : { 'aria-labelledby': labelledBy }),
    // A Base UI control reads both from `Field`; a platform one (`NativeSelect`) only from its props.
    ...(invalid === true && { 'aria-invalid': true as const }),
    ...(disabled === true && { disabled: true as const }),
  }
  // The value decides the pair at runtime as `ControlBinding<T>` decides it in the type.
  const pair =
    typeof value === 'boolean'
      ? { checked: value, onCheckedChange: set }
      : { value, onValueChange: (next: T | null) => set(next as T) }
  return { ...state, ...pair } as unknown as ControlBinding<T>
}
