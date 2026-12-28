/**
 * What a UI SDK control takes from a Base UI `Field` while the two libraries are both in the package:
 * the field's id, label, description, error, invalid and state attributes, `name`, `disabled` and the
 * form registration, as Base UI's own `Select` took them. Reached through Base UI's internal
 * contexts, the only ones that hold them. `sdk-fields` moves `Field` and deletes this module.
 */
import { useRegisterFieldControl } from '@base-ui/react/internals/field-register-control'
import { useFieldRootContext } from '@base-ui/react/internals/field-root-context'
import { useFormContext } from '@base-ui/react/internals/form-context'
import { useLabelableContext, useLabelableId } from '@base-ui/react/internals/labelable-provider'
import { useValueChanged } from '@base-ui/react/internals/useValueChanged'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type { FocusEvent, Ref, RefObject } from 'react'
import { LIST_POPUP } from '../core/list-popup'

/** The field's `name` and `disabled` win over the control's own, as on a Base UI control. */
export function useFieldBridgeRoot(own: {
  name?: string | undefined
  disabled?: boolean | undefined
}): { name: string | undefined; disabled: boolean } {
  const field = useFieldRootContext()
  return {
    name: field.name ?? own.name,
    disabled: field.disabled === true || own.disabled === true,
  }
}

export type FieldBridgeControl = {
  /** The control's own id; the field's label points at it. */
  id: string | undefined
  value: unknown
  /** What the value submits as; `''` counts as empty. */
  serialized: string
  /** What a `Form` reads for this control. Default `serialized`. */
  formValue?: unknown
  /** The hidden native input of the control: its validity is the field's (`required`). */
  input: (element: HTMLElement) => HTMLInputElement | null
  name: string | undefined
  disabled: boolean
  isEqual: (value: unknown, initial: unknown) => boolean
  'aria-labelledby': string | undefined
  'aria-describedby': string | undefined
}

/** The focusable element of a bridged control, and the attributes to spread on it. */
export type FieldBridge = {
  ref: RefObject<HTMLElement | null>
  props: Record<string, unknown> & {
    onFocus: () => void
    onBlur: (event: FocusEvent<HTMLElement>) => void
  }
}

/** The wrapper of a list control and the hidden input it renders inside it. */
const WRAPPER = '[data-slot="select"], [data-slot="combobox"]'
const FORM_INPUT = '[data-slot="select-form-input"], [data-slot="combobox-form-input"]'

/** The hidden input of a searchable select or a combobox, inside the wrapper around the control. */
export const wrappedInput = (control: HTMLElement): HTMLInputElement | null =>
  control.closest(WRAPPER)?.querySelector<HTMLInputElement>(FORM_INPUT) ?? null

/** A control that is its own form input: an Autocomplete's text field. */
export const ownInput = (control: HTMLElement): HTMLInputElement | null =>
  control instanceof HTMLInputElement ? control : null

/**
 * The field's description, invalid state and state attributes, on an item of a bridged group: the
 * group is the field's control and each item only shows its state.
 */
export function useFieldMember(
  disabled: boolean,
  describedBy?: string | undefined,
): Record<string, unknown> {
  const field = useFieldRootContext()
  const inField = useLabelableContext().controlId !== undefined
  const { state } = field
  const flags = {
    'data-invalid': state.valid === false,
    'data-valid': state.valid === true,
    'data-dirty': state.dirty,
    'data-touched': state.touched,
    'data-filled': state.filled,
    'data-focused': state.focused,
  }
  return {
    ...field.validation.getValidationProps(
      disabled,
      describedBy === undefined ? {} : { 'aria-describedby': describedBy },
    ),
    ...Object.fromEntries(
      Object.entries(flags)
        .filter(([, on]) => inField && on)
        .map(([key]) => [key, '']),
    ),
  }
}

type Bridged = {
  ref?: Ref<HTMLElement> | undefined
  onFocus?: ((event: never) => void) | undefined
  onBlur?: ((event: never) => void) | undefined
}

/**
 * The caller's `ref`, `onFocus` and `onBlur` joined with the bridge's, to spread after the caller's
 * own props. `target` picks the element the form focuses when it is not the one rendered.
 */
export function useBridged(
  bridge: FieldBridge,
  own: Bridged,
  target?: (element: HTMLElement) => HTMLElement | null,
): Record<string, unknown> {
  const { ref: bridgeRef, props } = bridge
  const ownRef = own.ref
  const ref = useCallback(
    (element: HTMLElement | null) => {
      bridgeRef.current = element === null ? null : (target?.(element) ?? element)
      if (typeof ownRef === 'function') return ownRef(element)
      if (ownRef) ownRef.current = element
      return undefined
    },
    [bridgeRef, ownRef, target],
  )
  return {
    ...props,
    ref,
    onFocus: (event: never) => {
      own.onFocus?.(event)
      props.onFocus()
    },
    onBlur: (event: never) => {
      own.onBlur?.(event)
      props.onBlur(event)
    },
  }
}

export function useFieldBridge(control: FieldBridgeControl): FieldBridge {
  const { value, serialized, name, disabled, isEqual, input: findInput } = control
  const formValue = 'formValue' in control ? control.formValue : serialized
  const field = useFieldRootContext()
  const labelable = useLabelableContext()
  const { clearErrors } = useFormContext()
  const ref = useRef<HTMLElement | null>(null)
  // Outside any field the library's own id stays.
  const inField = labelable.controlId !== undefined
  const labelableId = useLabelableId({ id: control.id })
  const id = inField ? labelableId : control.id

  useRegisterFieldControl(ref, labelableId, value, () => formValue, !disabled, name)
  const { setFilled } = field
  useLayoutEffect(() => {
    setFilled(value !== null && value !== undefined && serialized !== '')
  }, [value, serialized, setFilled])
  useValueChanged(value, () => {
    clearErrors(name)
    field.setDirty(!isEqual(value, field.validityData.initialValue))
    void field.validation.change(value)
  })
  // Native validity (`required`) is read off the hidden input the control renders beside itself.
  const { inputRef } = field.validation
  useEffect(() => {
    if (!inField) return
    const input = ref.current === null ? null : findInput(ref.current)
    if (input) (inputRef as { current: HTMLInputElement | null }).current = input
  })

  const member = useFieldMember(disabled, control['aria-describedby'])
  // As Base UI's `Select` did: the field's label outranks an `aria-label`, not an explicit id list.
  const labelledBy = control['aria-labelledby'] ?? labelable.labelId
  return {
    ref,
    props: {
      ...member,
      ...(id !== undefined && { id }),
      ...(labelledBy !== undefined && { 'aria-labelledby': labelledBy }),
      onFocus: () => {
        field.setFocused(true)
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        const next = event.relatedTarget
        // Focus moving inside a group, to another part of the control or into its popup has not
        // left the control.
        if (next instanceof Element) {
          if (event.currentTarget.contains(next) || next.closest(LIST_POPUP) !== null) return
          if (event.currentTarget.closest(WRAPPER)?.contains(next) === true) return
        }
        field.setTouched(true)
        field.setFocused(false)
        if (field.validationMode === 'onBlur') void field.validation.commit(value)
      },
    },
  }
}

/** The hidden native input a UI SDK control renders right after itself. */
const nextInput = (control: HTMLElement): HTMLInputElement | null =>
  control.nextElementSibling instanceof HTMLInputElement ? control.nextElementSibling : null

type ToggleOwn = Bridged & {
  id?: string | undefined
  value?: string | undefined
  'aria-labelledby'?: string | undefined
  'aria-describedby'?: string | undefined
}

/**
 * The field wiring of an on/off control (a switch, a lone checkbox): spread the result after the
 * caller's props.
 */
export function useToggleBridge(
  props: ToggleOwn,
  on: boolean,
  root: { name: string | undefined; disabled: boolean },
): Record<string, unknown> {
  const bridge = useFieldBridge({
    input: nextInput,
    id: props.id,
    value: on,
    formValue: on,
    serialized: on ? (props.value ?? 'on') : '',
    name: root.name,
    disabled: root.disabled,
    isEqual: Object.is,
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': props['aria-describedby'],
  })
  return useBridged(bridge, props)
}
