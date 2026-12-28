---
name: Field
use when: 'a control needs a label, a description and an error that screen readers connect to it'
never when: 'the control is alone in a toolbar or a table cell (name it with `aria-label`), or the form uses FormField'
instead: [FormField]
subpath: basalt-ui/ui/field
peers: []
slots: [field, field-label, field-description, field-error, field-set, field-legend, form]
---

# Field

A labelled control with an optional description and an error, on UI SDK's `Field`. Works with no
provider; a UI SDK control inside it picks up the label, description and error on its own.

## Props

### `Field`

```ts
Field({ label, description, error, invalid, name, className, children, ref, ...props }: FieldProps): ReactElement
  ref?: Ref<HTMLDivElement>  // Allows getting a ref to the component instance
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
  label: NonNullable<ReactNode>  // The visible name of the control
  description?: ReactNode  // Help text under the control, wired to it through `aria-describedby`
  error?: string  // An error as text
  children?: ReactNode  // The control: an `Input`, a `Select` trigger or any UI SDK control
```

### `FieldLabel`

The label of a `Field`. Use it directly only when `Field`'s own layout does not fit.

```ts
FieldLabel({ className, ...props }: FieldLabelProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
```

### `FieldDescription`

The help text of a `Field`.

```ts
FieldDescription({ className, ...props }: FieldDescriptionProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
```

### `FieldError`

The error text of a `Field`. Without `match` it shows when the control's validity fails, or with
the `Form`'s message for this field.

```ts
FieldError({ className, match, children, ...props }: FieldErrorProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
```

### `Fieldset`

A group of related fields under one legend, on a native `<fieldset>`: `disabled` disables every
control inside it.

```ts
Fieldset({ className, ...props }: FieldsetProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
```

### `FieldsetLegend`

The name of a `Fieldset`.

```ts
FieldsetLegend({ className, ...props }: FieldsetLegendProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
```

### `Form`

A native `<form>`: native validation shown by every `Field` inside it (no browser bubbles),
`errors` from the server and one `onFormSubmit` with the collected values.

```ts
Form<Values extends Record<string, unknown> = Record<string, unknown>>({ errors, onFormSubmit, className, ref, ...props }: FormProps<Values>): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
  errors?: Readonly<Record<string, FormError>>  // Messages from the server by control or field name
  onFormSubmit?: ((values: Values, details: FormSubmitDetails) => void)  // One submit with the collected values, in the types the controls hold
```

## `fieldVariants`

Part `field`.

No variant axes.

## `fieldsetVariants`

Part `fieldset`.

No variant axes.

## `formVariants`

Part `form`.

No variant axes.

## Slots

- `field`, `data-name="field"`
- `field-label`, `data-name="field-label"`
- `field-description`, `data-name="field-description"`
- `field-error`, `data-name="field-error"`
- `field-set`, `data-name="fieldset"`
- `field-legend`, `data-name="fieldset-legend"`
- `form`, `data-name="form"`
