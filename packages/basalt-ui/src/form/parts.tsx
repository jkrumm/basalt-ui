/**
 * The parts `useAppForm` binds: `f.FormField` (the `./controls` `FormField` reading its field from
 * the context), `form.Form` (the plain `<form noValidate>` a TanStack form needs, its fields
 * disabled while it submits) and `form.Footer` (the `./controls` `FormFooter` reading its form from
 * the context). Each is the structural part with the wiring an app wrote by hand done once.
 */
import { useStore } from '@tanstack/react-form'
import type { ReactElement, ReactNode } from 'react'
import type { FormAction } from '../controls/contract'
import { FormField } from '../controls/form-field'
import type { FormFieldProps } from '../controls/form-field'
import { FormFooter } from '../controls/form-footer'
import type { ValidActions } from '../controls/form-footer'
import { Fieldset } from '../ui/field'
import { useFieldContext, useFormContext } from './contexts'

/** `FormField` without its source: the field comes from the enclosing `form.AppField`, `T` its value. */
export type BoundFormFieldProps<T> = Omit<FormFieldProps<T>, 'field' | 'control'>

/**
 * The messages a field shows. A form-level schema checks every field when one is left, so its blur or
 * dynamic verdict on a field that was not left itself waits for that field's own blur or a submit.
 */
function useOwnErrors(field: ReturnType<typeof useFieldContext>): unknown[] {
  const submitted = useStore(field.form.store, (state) => state.submissionAttempts > 0)
  const { errors, errorMap, errorSourceMap, isBlurred } = field.state.meta
  if (submitted || isBlurred) return errors
  const painted = (['onBlur', 'onDynamic'] as const).filter((key) => errorSourceMap[key] === 'form')
  if (painted.length === 0) return errors
  return Object.entries(errorMap)
    .filter(([key, error]) => error !== undefined && !(painted as string[]).includes(key))
    .map(([, error]) => error as unknown)
}

/**
 * The label, the description and the first error of the enclosing `form.AppField`'s field.
 *
 * @example
 * <form.AppField name="name">{(f) => <f.FormField label="Name" required>{(bind) => <Input {...bind} />}</f.FormField>}</form.AppField>
 */
export function BoundFormField<T>(props: BoundFormFieldProps<T>): ReactElement {
  const field = useFieldContext<T>()
  const errors = useOwnErrors(field as ReturnType<typeof useFieldContext>)
  return (
    <FormField<T>
      {...props}
      field={{
        state: { value: field.state.value, meta: { errors } },
        handleChange: (next: T) => field.handleChange(next),
        handleBlur: () => field.handleBlur(),
      }}
    />
  )
}

export type FormProps = {
  /** Layout only (`max-w-xl`, `w-full`). */
  className?: string
  /** The submit meta `onSubmit` reads (`onSubmitMeta` types it): the mounted step of a `Stepper` form. */
  meta?: unknown
  /** The fields, rows, sections and the `form.Footer`. */
  children: ReactNode
}

/**
 * The `<form noValidate>` around a TanStack form: Enter and the primary submit through
 * `form.handleSubmit()`, never the browser's own validation, and every control is disabled while
 * the form submits.
 *
 * @example
 * <form.AppForm><form.Form>…<form.Footer actions={actions} /></form.Form></form.AppForm>
 */
export function Form({ className, meta, children }: FormProps): ReactElement {
  const form = useFormContext()
  const busy = useStore(form.store, (state) => state.isSubmitting)
  return (
    <form
      noValidate
      className={className}
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void (meta === undefined ? form.handleSubmit() : form.handleSubmit(meta))
      }}
    >
      <Fieldset disabled={busy}>{children}</Fieldset>
    </form>
  )
}

export type FooterProps<A extends readonly FormAction[]> = {
  /** At most five actions and one primary; the primary submits the form. */
  actions: A & ValidActions<A>
  /** Keeps the row in view at the bottom of the scrollport and reads `Unsaved changes` while dirty. */
  sticky?: boolean
  /** The floating unsaved bar: shown only while the form is dirty or saving (`FormFooter floating`). */
  floating?: boolean
  /** Layout only (`mt-4`, `w-full`). */
  className?: string
}

/**
 * The enclosing form's action row: `FormFooter` with its form read from `form.AppForm`.
 *
 * @example
 * <form.Footer actions={[{ label: 'Cancel', onClick: close }, { label: 'Save', primary: true }]} />
 */
export function Footer<const A extends readonly FormAction[]>({
  actions,
  sticky = false,
  floating = false,
  className,
}: FooterProps<A>): ReactElement {
  const form = useFormContext()
  return (
    <FormFooter<A>
      form={form}
      actions={actions}
      sticky={sticky}
      floating={floating}
      {...(className !== undefined && { className })}
    />
  )
}
