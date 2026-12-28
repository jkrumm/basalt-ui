/**
 * What every UI SDK radio group of basalt's needs: UI SDK identifies a radio by a string, so the
 * group maps other values to one and back, and takes its field state through the bridge.
 */
import type { RadioGroup as UiRadioGroup } from '@ui-sdk/react/radio'
import { createContext, createElement, isValidElement, useContext, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { useFieldRoot, useFormValue } from './form-values'

type UiProps = ComponentProps<typeof UiRadioGroup>

/** What `onValueChange` reports: UI SDK's details, `reason`, `cancel()` and `canceled`. */
export type RadioGroupChangeDetails = Parameters<NonNullable<UiProps['onValueChange']>>[1]

/** Each non-string value of one group, by the string UI SDK knows it by. */
type Values = Map<string, unknown>

const Registry = createContext<Values | null>(null)

/** A string stays itself; `null` submits empty, as before, and other values as their JSON. */
function keyOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (value === null || value === undefined) return ''
  return JSON.stringify(value) ?? String(value)
}

export function RadioValues({
  value,
  children,
}: {
  value: Values
  children: ReactNode
}): ReactElement {
  return createElement(Registry, { value }, children)
}

/** The string of one radio's value, remembered so the group can report the value itself. */
export function useRadioKey(value: unknown): string {
  const values = useContext(Registry)
  const key = keyOf(value)
  if (typeof value !== 'string') values?.set(key, value)
  return key
}

/** Whether a radio with `value={null}` is written among `children`, readable on the first render. */
export function holdsNullRadio(children: unknown): boolean {
  if (Array.isArray(children)) return children.some(holdsNullRadio)
  if (!isValidElement(children)) return false
  const props = children.props as { value?: unknown; children?: unknown }
  return props.value === null || holdsNullRadio(props.children)
}

type RadioGroupRoot<Value> = {
  value: Value | null | undefined
  defaultValue: Value | null | undefined
  onValueChange: ((value: Value, details: RadioGroupChangeDetails) => void) | undefined
  name: string | undefined
  disabled: boolean | undefined
  /** The caller's radios hold one whose value is `null` (`holdsNullRadio`, or an option). */
  hasNull?: boolean
}

/**
 * The value, name, disabled and field wiring of one group: spread `ui` after the caller's props on
 * UI SDK's `RadioGroup` and wrap it in `RadioValues` with `values`.
 */
export function useRadioGroupRoot<Value>({
  value,
  defaultValue,
  onValueChange,
  name,
  disabled,
  hasNull = false,
}: RadioGroupRoot<Value>): { values: Values; ui: Record<string, unknown> & Partial<UiProps> } {
  const [values] = useState<Values>(() => new Map())
  // `undefined` is "never picked"; a `null` the caller states picks the radio whose value is `null`.
  const [inner, setInner] = useState<Value | null | undefined>(defaultValue)
  const picked = value === undefined ? inner : value
  // `null` picks no radio, unless one's own value is `null`: the caller's markup says so on the first
  // render, the registry from then on (a radio a component of the caller's wraps).
  const key =
    picked === undefined || (picked === null && !hasNull && !values.has(keyOf(null)))
      ? null
      : keyOf(picked)
  const { name: submitted, disabled: off } = useFieldRoot({ name, disabled })
  useFormValue(submitted, picked ?? null, off)
  return {
    values,
    ui: {
      ...(submitted !== undefined && { name: submitted }),
      disabled: off,
      value: key,
      // An uncontrolled group resets to its default, or to nothing picked.
      ...((defaultValue !== undefined || value === undefined) && {
        defaultValue: defaultValue === undefined ? null : keyOf(defaultValue),
      }),
      onValueChange: (next, details) => {
        // A form reset back to nothing picked: there is no value to report.
        if (next === null && details.reason === 'reset') {
          if (value === undefined && !details.canceled) setInner(undefined)
          return
        }
        const chosen = (values.has(next ?? '') ? values.get(next ?? '') : next) as Value
        onValueChange?.(chosen, details)
        if (value === undefined && !details.canceled) setInner(chosen)
      },
    },
  }
}
