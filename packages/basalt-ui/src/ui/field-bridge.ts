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
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { FocusEvent, RefObject } from 'react'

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

/** The popup of a bridged control: focus that moves into it has not left the control. */
const POPUP = '[data-slot="select-content"]'

export function useFieldBridge(control: FieldBridgeControl): FieldBridge {
  const { value, serialized, name, disabled, isEqual } = control
  const field = useFieldRootContext()
  const labelable = useLabelableContext()
  const { clearErrors } = useFormContext()
  const ref = useRef<HTMLElement | null>(null)
  // Outside any field the library's own id stays.
  const inField = labelable.controlId !== undefined
  const labelableId = useLabelableId({ id: control.id })
  const id = inField ? labelableId : control.id

  useRegisterFieldControl(ref, labelableId, value, () => serialized, !disabled, name)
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
    const input = ref.current
      ?.closest('[data-slot="select"]')
      ?.querySelector<HTMLInputElement>('[data-slot="select-form-input"]')
    if (input) (inputRef as { current: HTMLInputElement | null }).current = input
  })

  const { state } = field
  const described = field.validation.getValidationProps(
    disabled,
    control['aria-describedby'] === undefined
      ? {}
      : { 'aria-describedby': control['aria-describedby'] },
  )
  // As Base UI's `Select` did: the field's label outranks an `aria-label`, not an explicit id list.
  const labelledBy = control['aria-labelledby'] ?? labelable.labelId
  const flags = {
    'data-invalid': state.valid === false,
    'data-valid': state.valid === true,
    'data-dirty': state.dirty,
    'data-touched': state.touched,
    'data-filled': state.filled,
    'data-focused': state.focused,
  }
  return {
    ref,
    props: {
      ...described,
      ...(id !== undefined && { id }),
      ...(labelledBy !== undefined && { 'aria-labelledby': labelledBy }),
      ...Object.fromEntries(
        Object.entries(flags)
          .filter(([, on]) => inField && on)
          .map(([key]) => [key, '']),
      ),
      onFocus: () => {
        field.setFocused(true)
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        const next = event.relatedTarget
        if (next instanceof Element && next.closest(POPUP) !== null) return
        field.setTouched(true)
        field.setFocused(false)
        if (field.validationMode === 'onBlur') void field.validation.commit(value)
      },
    },
  }
}
