/**
 * basalt's form hook: TanStack Form's `createFormHook` with basalt's parts bound, the pattern its
 * composition guide gives a design system, and `AppField` typed by the field's value: `f.FormField`
 * hands its control a `ControlBinding` of that value, so a number control in a string field does not
 * compile. An app registers its own field controls with `createAppForm({ controls })`; `f.<Name>` then
 * exists only on a field whose value is the control's. `useAppForm` adds one default, the revalidation
 * the forms skill teaches: a field checks when it is left, every field on submit, and every change
 * after a submit, so a fix clears its error at once. An option the app passes wins.
 */
import { createElement } from 'react'
import { createFormHook, revalidateLogic } from '@tanstack/react-form'
import type {
  DeepKeys,
  DeepValue,
  FieldApi,
  FieldAsyncValidateOrFn,
  FieldValidateOrFn,
  FormAsyncValidateOrFn,
  FormOptions,
  FormValidateOrFn,
  ReactFormExtendedApi,
  UseFieldOptionsBound,
} from '@tanstack/react-form'
import type {
  ComponentType,
  FunctionComponent,
  PropsWithChildren,
  ReactElement,
  ReactNode,
} from 'react'
import type { ControlBinding } from '../controls/contract'
import { fieldContext, formContext } from './contexts'
import { BoundFormField, Footer, Form } from './parts'
import type { BoundFormFieldProps } from './parts'

/** The keys a binding sets: a registered control takes its other props from the field part. */
type BindingKey =
  | 'value'
  | 'onValueChange'
  | 'checked'
  | 'onCheckedChange'
  | 'onBlur'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-invalid'
  | 'required'
  | 'disabled'
  | 'id'
  | 'className'

/** An app's field control: a component of a `ControlBinding` and props of its own. */
// oxlint-disable-next-line typescript/no-explicit-any -- a registry holds controls of every prop shape; each is read back through ValueOf and OwnProps
export type FieldControl = ComponentType<any>

/** The value a registered control binds: its `checked` for a toggle, else its `value`. */
type ValueOf<C> =
  C extends ComponentType<infer P>
    ? P extends { checked: infer B }
      ? B
      : P extends { value: infer V }
        ? V
        : never
    : never

type OwnProps<C> = C extends ComponentType<infer P> ? Omit<P, BindingKey> : never

/** `f.FormField` without its children: the frame a registered control is drawn in. */
type FieldFrameProps = Omit<BoundFormFieldProps<unknown>, 'children'>

/** `[A]` and `[B]` hold the same values: a control reads and writes exactly the field's value. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

/** What `f` carries beside TanStack's field: the parts, typed by the field's value `TData`. */
export type FieldParts<TData, Controls> = {
  FormField: (props: BoundFormFieldProps<TData>) => ReactElement
} & {
  [K in keyof Controls as Same<TData, ValueOf<Controls[K]>> extends true ? K : never]: (
    props: FieldFrameProps & OwnProps<Controls[K]>,
  ) => ReactElement
}

/** TanStack's `AppField`, its `f` carrying the parts typed by the field's value. */
export type AppField<
  TFormData,
  TFormOnMount extends undefined | FormValidateOrFn<TFormData>,
  TFormOnChange extends undefined | FormValidateOrFn<TFormData>,
  TFormOnChangeAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TFormOnBlur extends undefined | FormValidateOrFn<TFormData>,
  TFormOnBlurAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TFormOnSubmit extends undefined | FormValidateOrFn<TFormData>,
  TFormOnSubmitAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TFormOnDynamic extends undefined | FormValidateOrFn<TFormData>,
  TFormOnDynamicAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TFormOnServer extends undefined | FormAsyncValidateOrFn<TFormData>,
  TSubmitMeta,
  Controls,
> = <
  const TName extends DeepKeys<TFormData>,
  TData extends DeepValue<TFormData, TName>,
  TOnMount extends undefined | FieldValidateOrFn<TFormData, TName, TData>,
  TOnChange extends undefined | FieldValidateOrFn<TFormData, TName, TData>,
  TOnChangeAsync extends undefined | FieldAsyncValidateOrFn<TFormData, TName, TData>,
  TOnBlur extends undefined | FieldValidateOrFn<TFormData, TName, TData>,
  TOnBlurAsync extends undefined | FieldAsyncValidateOrFn<TFormData, TName, TData>,
  TOnSubmit extends undefined | FieldValidateOrFn<TFormData, TName, TData>,
  TOnSubmitAsync extends undefined | FieldAsyncValidateOrFn<TFormData, TName, TData>,
  TOnDynamic extends undefined | FieldValidateOrFn<TFormData, TName, TData>,
  TOnDynamicAsync extends undefined | FieldAsyncValidateOrFn<TFormData, TName, TData>,
>(
  props: UseFieldOptionsBound<
    TFormData,
    TName,
    TData,
    TOnMount,
    TOnChange,
    TOnChangeAsync,
    TOnBlur,
    TOnBlurAsync,
    TOnSubmit,
    TOnSubmitAsync,
    TOnDynamic,
    TOnDynamicAsync
  > & {
    children: (
      field: FieldApi<
        TFormData,
        TName,
        TData,
        TOnMount,
        TOnChange,
        TOnChangeAsync,
        TOnBlur,
        TOnBlurAsync,
        TOnSubmit,
        TOnSubmitAsync,
        TOnDynamic,
        TOnDynamicAsync,
        TFormOnMount,
        TFormOnChange,
        TFormOnChangeAsync,
        TFormOnBlur,
        TFormOnBlurAsync,
        TFormOnSubmit,
        TFormOnSubmitAsync,
        TFormOnDynamic,
        TFormOnDynamicAsync,
        TFormOnServer,
        TSubmitMeta
      > &
        FieldParts<DeepValue<TFormData, TName>, Controls>,
    ) => ReactNode
  },
) => ReactNode

/** What `useAppForm` returns: TanStack's form, basalt's `form.Form` and `form.Footer`, and the typed `AppField`. */
export type AppFormApi<
  TFormData,
  TOnMount extends undefined | FormValidateOrFn<TFormData>,
  TOnChange extends undefined | FormValidateOrFn<TFormData>,
  TOnChangeAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnBlur extends undefined | FormValidateOrFn<TFormData>,
  TOnBlurAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnSubmit extends undefined | FormValidateOrFn<TFormData>,
  TOnSubmitAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnDynamic extends undefined | FormValidateOrFn<TFormData>,
  TOnDynamicAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnServer extends undefined | FormAsyncValidateOrFn<TFormData>,
  TSubmitMeta,
  Controls = Record<never, never>,
> = ReactFormExtendedApi<
  TFormData,
  TOnMount,
  TOnChange,
  TOnChangeAsync,
  TOnBlur,
  TOnBlurAsync,
  TOnSubmit,
  TOnSubmitAsync,
  TOnDynamic,
  TOnDynamicAsync,
  TOnServer,
  TSubmitMeta
> & {
  Form: typeof Form
  Footer: typeof Footer
  AppForm: ComponentType<PropsWithChildren>
  AppField: AppField<
    TFormData,
    TOnMount,
    TOnChange,
    TOnChangeAsync,
    TOnBlur,
    TOnBlurAsync,
    TOnSubmit,
    TOnSubmitAsync,
    TOnDynamic,
    TOnDynamicAsync,
    TOnServer,
    TSubmitMeta,
    Controls
  >
}

/** `useAppForm` of a hook with `Controls` registered. */
export type UseAppForm<Controls> = <
  TFormData,
  TOnMount extends undefined | FormValidateOrFn<TFormData>,
  TOnChange extends undefined | FormValidateOrFn<TFormData>,
  TOnChangeAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnBlur extends undefined | FormValidateOrFn<TFormData>,
  TOnBlurAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnSubmit extends undefined | FormValidateOrFn<TFormData>,
  TOnSubmitAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnDynamic extends undefined | FormValidateOrFn<TFormData>,
  TOnDynamicAsync extends undefined | FormAsyncValidateOrFn<TFormData>,
  TOnServer extends undefined | FormAsyncValidateOrFn<TFormData>,
  TSubmitMeta,
>(
  options: FormOptions<
    TFormData,
    TOnMount,
    TOnChange,
    TOnChangeAsync,
    TOnBlur,
    TOnBlurAsync,
    TOnSubmit,
    TOnSubmitAsync,
    TOnDynamic,
    TOnDynamicAsync,
    TOnServer,
    TSubmitMeta
  >,
) => AppFormApi<
  TFormData,
  TOnMount,
  TOnChange,
  TOnChangeAsync,
  TOnBlur,
  TOnBlurAsync,
  TOnSubmit,
  TOnSubmitAsync,
  TOnDynamic,
  TOnDynamicAsync,
  TOnServer,
  TSubmitMeta,
  Controls
>

/**
 * The form a `withForm` section receives: its validators are the caller's, read as any, and an
 * unnamed submit meta is any too, as TanStack's own `withForm` reads them.
 */
export type SectionForm<TFormData, TSubmitMeta, Controls> = AppFormApi<
  TFormData,
  // oxlint-disable-next-line typescript/no-explicit-any -- TanStack's withForm reads the caller's validators as any too (UnwrapDefaultOrAny)
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  any,
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  unknown extends TSubmitMeta ? any : TSubmitMeta,
  Controls
>

/** `withForm` of a hook with `Controls` registered. */
export type WithForm<Controls> = <
  TFormData,
  TSubmitMeta = unknown,
  TRenderProps extends object = {},
>(options: {
  /** Types the form only; the section reads the form it is passed. */
  defaultValues?: TFormData
  onSubmitMeta?: TSubmitMeta
  props?: TRenderProps
  render: FunctionComponent<
    PropsWithChildren<
      NoInfer<TRenderProps> & { form: SectionForm<TFormData, TSubmitMeta, Controls> }
    >
  >
}) => FunctionComponent<
  PropsWithChildren<TRenderProps & { form: SectionForm<TFormData, TSubmitMeta, Controls> }>
>

/** The props the field's frame takes; a new one fails the types until it is named here. */
const FRAME_KEYS: Record<keyof FieldFrameProps, true> = {
  label: true,
  labelHidden: true,
  description: true,
  required: true,
  disabled: true,
  layout: true,
  id: true,
  icon: true,
  className: true,
}

/** A registered control as a field part: the field's frame around the control, bound to the field. */
function fieldPart(Control: FieldControl): (props: Record<string, unknown>) => ReactElement {
  return function FieldPart(props) {
    const frame: Record<string, unknown> = {}
    const own: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(props)) {
      if (Object.hasOwn(FRAME_KEYS, key)) frame[key] = value
      else own[key] = value
    }
    const draw = (bind: ControlBinding<unknown>): ReactElement =>
      createElement(Control, { ...bind, ...own })
    // The child is a function of the binding, passed as the element's child, never a `children` prop.
    const element = createElement as (type: unknown, props: unknown, child: unknown) => ReactElement
    return element(BoundFormField, frame, draw)
  }
}

/** Blur before the first submit, every change after it. */
const BLUR_THEN_CHANGE = revalidateLogic({ mode: 'blur', modeAfterSubmission: 'change' })

/**
 * Wraps a bound `useAppForm` so it defaults `validationLogic` to blur-then-change. The wrapper adds
 * one option in front of the app's and returns what the hook returns.
 */
function withRevalidation(hook: (options: never) => unknown): (options: object) => unknown {
  const call = hook as unknown as (options: object) => unknown
  return (options) => call({ validationLogic: BLUR_THEN_CHANGE, ...options })
}

/**
 * A form hook with the app's own field controls registered beside `FormField`: each control is a
 * component of a `ControlBinding` and props of its own, and `f.<Name>` draws it in the field's frame
 * (label, description, error). `f.<Name>` exists only on a field whose value is the control's, so a
 * money control on a string field does not compile. Call it once, at module scope.
 *
 * @useWhen an app's own control (a money input, a color token picker) recurs across forms and should bind like a shipped one
 * @neverWhen the control is used once: draw it in `f.FormField`'s children, `(bind) => <Money {...bind} />`
 * @instead FormField, useAppForm
 *
 * @example
 * function Money(props: ControlBinding<number | null> & { currency: string }) { … }
 * export const { useAppForm, withForm } = createAppForm({ controls: { Money } })
 * <form.AppField name="price">{(f) => <f.Money label="Price" currency="EUR" />}</form.AppField>
 */
export function createAppForm<const Controls extends Record<string, FieldControl>>({
  controls,
}: {
  controls: Controls
}): { useAppForm: UseAppForm<Controls>; withForm: WithForm<Controls> } {
  const parts: Record<string, FieldControl> = { FormField: BoundFormField }
  for (const [name, Control] of Object.entries(controls)) {
    if (name === 'FormField')
      throw new Error('[basalt] createAppForm: `FormField` is a basalt part')
    parts[name] = fieldPart(Control)
  }
  const bound = createFormHook({
    fieldContext,
    formContext,
    fieldComponents: parts,
    formComponents: { Form, Footer },
  })
  return {
    useAppForm: withRevalidation(bound.useAppForm) as unknown as UseAppForm<Controls>,
    withForm: bound.withForm as unknown as WithForm<Controls>,
  }
}

const basalt = createAppForm({ controls: {} })

/**
 * A TanStack form with basalt's parts: `f.FormField` on every `form.AppField`, typed by the field's
 * value, and `form.Form` and `form.Footer` inside `form.AppForm`. Takes `useForm`'s options;
 * `validationLogic` defaults to blur, then change after the first submit, so a schema goes on
 * `onDynamic`.
 *
 * @useWhen a submit form: a create or edit dialog, a settings page with a Save
 * @neverWhen the control applies at once (a `FormField control={handle}` on a store), or it filters a view (a `FilterSet`)
 * @instead FormField, FilterSet
 *
 * @example
 * const form = useAppForm({ defaultValues, validators: { onSubmitAsync: toSubmitErrors(save) }, onSubmit })
 * <form.AppForm><form.Form>
 *   <form.AppField name="name" validators={{ onDynamic: NAME }}>
 *     {(f) => <f.FormField label="Name" required>{(bind) => <Input {...bind} />}</f.FormField>}
 *   </form.AppField>
 *   <form.Footer actions={[{ label: 'Save', primary: true }]} />
 * </form.Form></form.AppForm>
 */
export const useAppForm: UseAppForm<Record<never, never>> = basalt.useAppForm

/**
 * A component that renders part of a form passed to it: a section of a long form, one step of a
 * `Stepper` form. `defaultValues` only types the form.
 *
 * @useWhen a long form splits into components that each render some of its fields
 * @neverWhen the fields fit the one component that calls `useAppForm`
 * @instead useAppForm
 *
 * @example
 * const Contact = withForm({ defaultValues, render: function Render({ form }) { return <form.AppField name="email">…</form.AppField> } })
 */
export const withForm: WithForm<Record<never, never>> = basalt.withForm
