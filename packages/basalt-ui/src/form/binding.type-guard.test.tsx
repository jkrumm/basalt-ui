/**
 * Type fixtures of the control binding (reach-controls): a control whose value type is not its
 * field's does not compile, on `FormField field`, on `FormField control` and on `f.FormField`; a
 * registered control exists on a field of its value only. Compiled by tsc, never run for behaviour.
 */
import { test } from 'bun:test'
import type { ReactElement } from 'react'
import type { ControlBinding } from '../controls/contract'
import { FormField } from '../controls/form-field'
import type { ControlHandle } from '../core/ports'
import { Input } from '../ui/input'
import { NumberField } from '../ui/number-field'
import { Select } from '../ui/select'
import { Switch } from '../ui/switch'
import { createAppForm, useAppForm } from './hook'

declare const text: ControlHandle<string>
declare const count: ControlHandle<number | null>
declare const on: ControlHandle<boolean>

export function Handles(): ReactElement {
  return (
    <>
      <FormField label="Name" control={text}>
        {(bind) => <Input {...bind} />}
      </FormField>
      <FormField label="Count" control={count}>
        {(bind) => <NumberField {...bind} />}
      </FormField>
      <FormField label="On" control={on}>
        {(bind) => <Switch {...bind} />}
      </FormField>
      <FormField label="Name" control={text}>
        {/* @ts-expect-error -- a number control in a string field */}
        {(bind) => <NumberField {...bind} />}
      </FormField>
      <FormField label="Count" control={count}>
        {/* @ts-expect-error -- a text control in a number field */}
        {(bind) => <Input {...bind} />}
      </FormField>
    </>
  )
}

export function Bound(): ReactElement {
  const form = useAppForm({ defaultValues: { name: '', seats: 1 as number | null } })
  return (
    <form.AppForm>
      <form.AppField name="name">
        {(f) => <f.FormField label="Name">{(bind) => <Input {...bind} />}</f.FormField>}
      </form.AppField>
      <form.AppField name="seats">
        {(f) => <f.FormField label="Seats">{(bind) => <NumberField {...bind} />}</f.FormField>}
      </form.AppField>
      <form.AppField name="name">
        {(f) => (
          <f.FormField label="Name">
            {/* @ts-expect-error -- a number control in a string field */}
            {(bind) => <NumberField {...bind} />}
          </f.FormField>
        )}
      </form.AppField>
    </form.AppForm>
  )
}

const OPTIONS = [{ value: 'a', label: 'Alpha' }]

/** The binding carries the field's name, so a control that must be named needs no second label. */
export function Named(): ReactElement {
  return (
    <FormField label="Side" control={text}>
      {(bind) => <Select {...bind} options={OPTIONS} />}
    </FormField>
  )
}

function Money(props: ControlBinding<number | null> & { currency: string }): ReactElement {
  return <NumberField {...props} format={{ style: 'currency', currency: props.currency }} />
}
const app = createAppForm({ controls: { Money } })

export function Registered(): ReactElement {
  const form = app.useAppForm({ defaultValues: { name: '', price: 0 as number | null } })
  return (
    <form.AppForm>
      <form.AppField name="price">{(f) => <f.Money label="Price" currency="EUR" />}</form.AppField>
      <form.AppField name="name">
        {/* @ts-expect-error -- Money binds a number: a string field has no f.Money */}
        {(f) => <f.Money label="Name" currency="EUR" />}
      </form.AppField>
    </form.AppForm>
  )
}

test('the binding fixtures compile', () => {})
