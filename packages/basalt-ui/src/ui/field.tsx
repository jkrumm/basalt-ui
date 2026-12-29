import {
  Field as UiField,
  FieldDescription as UiFieldDescription,
  FieldError as UiFieldError,
  FieldLabel as UiFieldLabel,
  FieldLegend as UiFieldLegend,
  FieldSet as UiFieldSet,
} from '@ui-sdk/react/field'
import { cva } from 'class-variance-authority'
import { createContext, use, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ComponentProps, FormEvent, ReactElement, ReactNode, Ref } from 'react'
import { cn } from '../core/cn'
import {
  FieldMemberContext,
  FieldSetDisabledContext,
  FormContext,
  useFormError,
} from './form-values'
import type { FormContextValue, FormError } from './form-values'

/**
 * The `Field` cva table: a label, a control, a description and an error stacked with one gap. No
 * axes; display belongs to the table, so a caller never re-lays it out.
 *
 * @example
 * fieldVariants() // class string for a hand-built wrapper
 */
export const fieldVariants = cva('flex flex-col gap-1.5')

/**
 * The `Fieldset` cva table: a legend over a group of `Field`s.
 *
 * @example
 * fieldsetVariants()
 */
export const fieldsetVariants = cva('flex min-w-0 flex-col gap-3 border-0 p-0')

/**
 * The `Form` cva table: the vertical rhythm between fields.
 *
 * @example
 * formVariants()
 */
export const formVariants = cva('flex flex-col gap-4')

/** Every `data-slot` this module renders, from the part's name to UI SDK's slot. */
export const fieldParts = {
  field: 'field',
  'field-label': 'field-label',
  'field-description': 'field-description',
  'field-error': 'field-error',
  fieldset: 'field-set',
  'fieldset-legend': 'field-legend',
  form: 'form',
} as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`w-full`, `max-w-sm`, `mt-2`). Display belongs to the part. */
  className?: string
}

export type FieldLabelProps = Layout<ComponentProps<typeof UiFieldLabel>>
export type FieldDescriptionProps = Layout<ComponentProps<typeof UiFieldDescription>>
export type FieldErrorProps = Layout<ComponentProps<typeof UiFieldError>>
export type FieldsetProps = Layout<ComponentProps<typeof UiFieldSet>>
export type FieldsetLegendProps = Layout<ComponentProps<typeof UiFieldLegend>>

/** The second argument of `onFormSubmit`. */
export type FormSubmitDetails = { reason: 'none'; event: Event }

export type FormProps<Values extends Record<string, unknown> = Record<string, unknown>> = Layout<
  ComponentProps<'form'>
> & {
  /** Messages from the server by control or field name. Editing that control clears its message. */
  errors?: Readonly<Record<string, FormError>> | undefined
  /** One submit with the collected values, in the types the controls hold. Prevents the page load. */
  onFormSubmit?: ((values: Values, details: FormSubmitDetails) => void) | undefined
}

export type FieldProps = Layout<Omit<ComponentProps<typeof UiField>, 'children'>> & {
  /** The visible name of the control. Required: an unlabelled control has no accessible name. */
  label: NonNullable<ReactNode>
  /** Help text under the control, wired to it through `aria-describedby`. */
  description?: ReactNode
  /** An error as text. Shown and announced when set, and marks the control invalid. */
  error?: string
  /** The control: an `Input`, a `Select` trigger or any UI SDK control. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement> | undefined
}

/** The server's message of the field around a `FieldError`. */
const ServerError = createContext<FormError | undefined>(undefined)

/** The name of the first named control inside, for a field that states none. */
function useControlName(active: boolean): [string | undefined, (el: HTMLElement | null) => void] {
  const [name, setName] = useState<string>()
  const watch = useRef<MutationObserver | null>(null)
  // Watched, since a control may mount or be renamed after its field.
  const ref = useCallback(
    (el: HTMLElement | null) => {
      watch.current?.disconnect()
      watch.current = null
      if (!active || el === null) return
      const read = (): void => {
        const named = el.querySelector('[data-field-name], [name]:not([name=""])')
        setName(named?.getAttribute('data-field-name') ?? named?.getAttribute('name') ?? undefined)
      }
      read()
      watch.current = new MutationObserver(read)
      watch.current.observe(el, {
        childList: true,
        subtree: true,
        attributeFilter: ['name', 'data-field-name'],
      })
    },
    [active],
  )
  return [name, ref]
}

/**
 * A labelled control with an optional description and an error, on UI SDK's `Field`. Works with no
 * provider; a UI SDK control inside it picks up the label, description and error on its own.
 *
 * @useWhen a control needs a label, a description and an error that screen readers connect to it
 * @neverWhen the control is alone in a toolbar or a table cell (name it with `aria-label`), or the form uses FormField
 * @instead FormField
 * @example
 * <Field label="Email" description="We never share it." error={errors.email}>
 *   <Input type="email" value={email} onValueChange={setEmail} />
 * </Field>
 */
export function Field({
  label,
  description,
  error,
  invalid,
  name,
  className,
  children,
  ref,
  ...props
}: FieldProps): ReactElement {
  const form = use(FormContext)
  const [controlName, nameRef] = useControlName(form !== null && name === undefined)
  const server = useFormError(name ?? controlName)
  const merged = useCallback(
    (el: HTMLDivElement | null) => {
      nameRef(el)
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [nameRef, ref],
  )
  const bad = invalid ?? (error || server !== undefined ? true : undefined)
  const id = useId()
  const descriptionId = `${id}-description`
  const labelId = `${id}-label`
  const errorId = `${id}-error`
  const described = [description ? descriptionId : '', error ? errorId : ''].join(' ').trim()
  const member = useMemo(
    () => ({ invalid: bad === true, describedBy: described, labelId }),
    [bad, described, labelId],
  )
  return (
    <ServerError value={server}>
      <FieldMemberContext value={member}>
        <UiField
          {...props}
          {...(name !== undefined && { name })}
          {...(bad !== undefined && { invalid: bad })}
          ref={merged}
          className={cn(fieldVariants(), className)}
        >
          <FieldLabel id={labelId}>{label}</FieldLabel>
          {children}
          {description ? (
            <FieldDescription id={descriptionId}>{description}</FieldDescription>
          ) : null}
          {error ? (
            <FieldError id={errorId} match>
              {error}
            </FieldError>
          ) : null}
        </UiField>
      </FieldMemberContext>
    </ServerError>
  )
}

/**
 * The label of a `Field`. Use it directly only when `Field`'s own layout does not fit.
 *
 * @example
 * <FieldLabel>Name</FieldLabel>
 */
export function FieldLabel({ className, ...props }: FieldLabelProps): ReactElement {
  return (
    <UiFieldLabel
      {...props}
      data-name="field-label"
      className={cn('text-sm font-medium text-foreground', className)}
    />
  )
}

/**
 * The help text of a `Field`.
 *
 * @example
 * <FieldDescription>Used on invoices.</FieldDescription>
 */
export function FieldDescription({ className, ...props }: FieldDescriptionProps): ReactElement {
  return (
    <UiFieldDescription
      {...props}
      data-name="field-description"
      className={cn('text-xs text-muted-foreground', className)}
    />
  )
}

/** A server's messages as one line each. */
function messages(error: FormError): ReactNode {
  if (typeof error === 'string') return error
  if (error.length < 2) return error[0]
  return (
    <ul>
      {error.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  )
}

/**
 * The error text of a `Field`. Without `match` it shows when the control's validity fails, or with
 * the `Form`'s message for this field.
 *
 * @example
 * <FieldError match>Required</FieldError>
 */
export function FieldError({
  className,
  match,
  children,
  ...props
}: FieldErrorProps): ReactElement {
  const server = use(ServerError)
  const fromServer = match === undefined && server !== undefined
  const text = children ?? (fromServer ? messages(server) : undefined)
  return (
    <UiFieldError
      {...props}
      data-name="field-error"
      {...(fromServer ? { match: true } : match !== undefined && { match })}
      {...(text !== undefined && { children: text })}
      className={cn('text-xs text-bad', className)}
    />
  )
}

/**
 * A group of related fields under one legend, on a native `<fieldset>`: `disabled` disables every
 * control inside it.
 *
 * @example
 * <Fieldset>
 *   <FieldsetLegend>Billing</FieldsetLegend>
 *   <Field label="Name"><Input /></Field>
 * </Fieldset>
 */
export function Fieldset({ className, ...props }: FieldsetProps): ReactElement {
  const inherited = use(FieldSetDisabledContext)
  return (
    <FieldSetDisabledContext value={inherited || props.disabled === true}>
      <UiFieldSet {...props} data-name="fieldset" className={cn(fieldsetVariants(), className)} />
    </FieldSetDisabledContext>
  )
}

/**
 * The name of a `Fieldset`.
 *
 * @example
 * <FieldsetLegend>Billing</FieldsetLegend>
 */
export function FieldsetLegend({ className, ...props }: FieldsetLegendProps): ReactElement {
  return (
    <UiFieldLegend
      {...props}
      data-name="fieldset-legend"
      // Floated, a native legend is an ordinary flex item, so the fieldset's gap follows it.
      className={cn('float-left w-full text-sm font-medium text-foreground', className)}
    />
  )
}

/** Focuses the first invalid control: its own element, or the visible one of its field. */
function focusFirstInvalid(form: HTMLFormElement): void {
  if (form.querySelector(':focus[aria-invalid="true"]') !== null) return
  const first = form.querySelector<HTMLElement>(
    '[aria-invalid="true"]:not(fieldset), :invalid:not(fieldset):not(form)',
  )
  if (first === null) return
  const target =
    first.closest('[aria-hidden="true"]') === null && first.tabIndex >= 0
      ? first
      : first
          .closest('[data-slot="field"]')
          ?.querySelector<HTMLElement>('button, input:not([type="hidden"]), textarea, select')
  target?.focus()
}

/** `FormData` by name (a repeated name is a list), under the values the controls registered. */
function collect(
  form: HTMLFormElement,
  readers: Iterable<() => readonly [string, unknown] | null>,
): Record<string, unknown> {
  const data = new FormData(form)
  const values: Record<string, unknown> = {}
  for (const name of new Set(data.keys())) {
    const all = data.getAll(name)
    values[name] = all.length > 1 ? all : all[0]
  }
  for (const read of readers) {
    const entry = read()
    if (entry !== null) values[entry[0]] = entry[1]
  }
  return values
}

/**
 * A native `<form>`: native validation shown by every `Field` inside it (no browser bubbles),
 * `errors` from the server and one `onFormSubmit` with the collected values.
 *
 * @useWhen a small form with no form engine validates natively and submits its values once
 * @neverWhen the form is a TanStack form with `FormField`s: its native validity stops the submit before the engine runs, so use a plain `<form noValidate>`
 *
 * @example
 * <Form errors={serverErrors} onFormSubmit={(values) => save(values)}>
 *   <Field label="Name"><Input name="name" required /></Field>
 *   <Button type="submit" variant="primary">Save</Button>
 * </Form>
 */
export function Form<Values extends Record<string, unknown> = Record<string, unknown>>({
  errors,
  onFormSubmit,
  className,
  ref,
  ...props
}: FormProps<Values>): ReactElement {
  // The native handlers, which the form's own run ahead of.
  const { onSubmit, onChange, onInput, ...attrs } = props
  const element = useRef<HTMLFormElement | null>(null)
  const submitted = useRef(false)
  const readers = useRef(new Set<() => readonly [string, unknown] | null>())
  // The server's messages, less those of controls edited since.
  const [shown, setShown] = useState({ from: errors, left: errors ?? {} })
  if (shown.from !== errors) setShown({ from: errors, left: errors ?? {} })
  const register = useCallback<FormContextValue['register']>((read) => {
    readers.current.add(read)
    return () => {
      readers.current.delete(read)
    }
  }, [])
  const changed = useCallback((name: string) => {
    setShown((now) => {
      if (!Object.hasOwn(now.left, name)) return now
      const { [name]: _, ...left } = now.left
      return { from: now.from, left }
    })
  }, [])
  const context = useMemo(
    () => ({ errors: shown.left, answer: shown.from, register, changed }),
    [shown, register, changed],
  )
  useEffect(() => {
    if (!submitted.current || element.current === null) return
    submitted.current = false
    focusFirstInvalid(element.current)
  }, [errors])
  const merged = useCallback(
    (el: HTMLFormElement | null) => {
      element.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )
  const clear = (event: FormEvent<HTMLFormElement>): void => {
    const name = (event.target as Partial<HTMLInputElement>).name
    if (name !== undefined) changed(name)
  }
  return (
    <FormContext value={context}>
      <form
        noValidate
        {...attrs}
        ref={merged}
        data-slot="form"
        className={cn(formVariants(), className)}
        onChange={(event) => {
          onChange?.(event)
          clear(event)
        }}
        onInput={(event) => {
          onInput?.(event)
          clear(event)
        }}
        onSubmit={(event) => {
          // Fires `invalid` on each failing control, which is what a `Field` shows its error on.
          if (!event.currentTarget.checkValidity()) {
            event.preventDefault()
            focusFirstInvalid(event.currentTarget)
            return
          }
          submitted.current = true
          onSubmit?.(event)
          if (onFormSubmit === undefined) return
          event.preventDefault()
          onFormSubmit(collect(event.currentTarget, readers.current) as Values, {
            reason: 'none',
            event: event.nativeEvent,
          })
        }}
      />
    </FormContext>
  )
}
