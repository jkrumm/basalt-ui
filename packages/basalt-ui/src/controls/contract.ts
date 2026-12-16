/**
 * Controls contract: the public types of `spec`, `filterSlot`, `FilterSet`, `ViewTabs`,
 * `ControlHome`, `FormField`, `useFormDraft`, `FormFooter` and `toSubmitErrors`. Types only, no
 * value symbols. Pinned by `check-contract-frozen`; a change needs a `chore: contract amendment`
 * commit. Sketched in docs/v3/concepts/controls-url-state.md section 5 and
 * docs/v3/concepts/state-persistence-forms.md section 6. The handle, slot and structural form
 * types live in `src/core/ports.ts`.
 */
import type { ReactNode } from 'react'
import type {
  ControlBinding,
  ControlHandle,
  ControlKind,
  FieldLike,
  FormLike,
  IconComponent,
} from '../core/ports'

// ---- Binding (reach-controls) -------------------------------------------------------------
// The binding and the declared kind live in `src/core/ports.ts`, so a page or card part draws a
// kind without importing the control tier.

export type { ControlBinding, ControlKind, ControlKindContext, ControlSize } from '../core/ports'

/** Every built-in form, of any value: what a list of specs of different values may carry. */
type AnyBuiltInForm =
  | 'switch'
  | 'checkbox'
  | 'number'
  | 'slider'
  | 'combobox'
  | 'segmented'
  | 'select'
  | 'input'
  | 'search'
  | 'date-stepper'

/** The built-in forms of a handle's value: the first of each is the default. */
export type BuiltInForm<T> = 0 extends 1 & T
  ? AnyBuiltInForm
  : [T] extends [boolean]
    ? 'switch' | 'checkbox'
    : [T] extends [number]
      ? 'number' | 'slider'
      : [T] extends [readonly string[]]
        ? 'combobox' | 'segmented'
        : [T] extends [string]
          ? 'select' | 'segmented' | 'input' | 'search' | 'date-stepper'
          : 'select' | 'segmented'

/** What `as` takes: a built-in form of the value, or a kind declared for it. */
export type ControlForm<T> = BuiltInForm<T> | ControlKind<T>

// ---- Specs (controls-url-state 5) ---------------------------------------------------------

/**
 * Runtime option catalogue; same shape as `ControlHandle.options`. An option is disabled with a
 * `reason` that names why (an info hint beside the control says it); `disabled: false` is not a
 * form, leave the key out. A value that is a disabled option stays drawn as selected.
 */
export type FilterOption<T> =
  | { value: T; label: string; disabled?: never; reason?: never }
  | { value: T; label: string; disabled: true; reason: string }

// minimal; concept elides it
export type FilterScope = 'global' | 'page' | 'widget'

/** Product of `spec(handle, label, options)`. `Scope` lets a card slot reject a global spec. */
export type FilterSpec<T, Scope extends FilterScope = FilterScope> = {
  handle: ControlHandle<T>
  label: string
  scope: Scope
  options?: readonly FilterOption<T>[]
  clearable?: boolean
  placeholder?: string
  /** Counts per option, from `facetCounts` over the rows the other filters keep. */
  facets?: readonly { value: T; count: number }[]
  /** A built-in form of the value, or a declared kind; an unknown name does not compile. */
  as?: ControlForm<T>
  /** The step of a `date-stepper`. Default `day`. */
  unit?: 'day' | 'week' | 'month'
  /** A `date-stepper`'s clock in epoch ms, for a page on a fixed time. Default: the live clock. */
  now?: number
  /** The IANA zone that decides a `date-stepper`'s today. Default: the app's `timeZone`. */
  timeZone?: string
  /**
   * False hides the control on that route: the pill, its row in the compact sheet and its place in
   * the `Filters (n)` count. Read where the slot is drawn with a route (the shell header); a slot in
   * a page bar or a card draws every spec.
   */
  when?: (route: { pathname: string }) => boolean
}

/**
 * Options argument of `spec(handle, label, options)`. `T` types the options and facets (a multi's
 * members, a range's presets), `V` the handle's whole value, which picks the forms `as` takes.
 */
export type SpecOptions<T, V = T> = Pick<
  FilterSpec<T>,
  'options' | 'clearable' | 'placeholder' | 'facets' | 'unit' | 'now' | 'timeZone' | 'when'
> & { as?: ControlForm<V> }

// ---- Homes and presentation ---------------------------------------------------------------

export type ControlHome =
  | 'page-bar'
  | 'section-header'
  | 'view-mode'
  | 'card-header'
  | 'tool'
  | 'form-row'
  | 'aside'
  | 'sheet'
  | 'side-panel'
  | 'overlay'
  | 'command'

export type ControlPresentation = 'pill' | 'row' | 'inline'

/** Never a `variant` prop. A `FilterSet` outside any `ControlHome` is `pill`. */
export type HomePresentation = {
  'page-bar': 'pill'
  'section-header': 'pill'
  'view-mode': 'pill'
  'card-header': 'inline'
  tool: 'inline'
  'form-row': 'row'
  aside: 'row'
  sheet: 'row'
  'side-panel': 'row'
  overlay: 'row'
  command: 'row'
}

export type ControlHomeProps = { home: ControlHome; children?: ReactNode }

export type FilterSetProps = {
  // `any` is the concept's `FilterSpec<any>[]`: handles of different `T` share one list
  // oxlint-disable-next-line typescript/no-explicit-any
  specs: readonly FilterSpec<any>[]
  /** The rows the filters keep, of all: the folded set's "Showing N of M". */
  match?: { shown: number; total: number }
}

/** The bound field is `state`. */
export type ViewTabsBinding<T extends string = string> = { state: ControlHandle<T> }

// ---- Forms (state-persistence-forms 6) ----------------------------------------------------

/** The control, drawn from the binding the field hands it: `(bind) => <Input {...bind} />`. */
type FormFieldBase<T> = { label: string; children: (binding: ControlBinding<T>) => ReactNode }

/** Two arms: a TanStack-shaped `field`, or a store-bound `control`. */
export type FormFieldProps<T = unknown> = FormFieldBase<T> &
  ({ field: FieldLike<T>; control?: never } | { control: ControlHandle<T>; field?: never })

// Mirrors the Standard Schema spec (and `src/register.ts`) so any schema library's result unifies;
// declared here because a pinned contract cannot import 2.x implementation files.
export type SchemaIssue = {
  readonly message: string
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined
}

export type StandardSchemaV1<Input = unknown, Output = Input> = {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown,
    ) =>
      | { readonly value: Output; readonly issues?: undefined }
      | { readonly issues: readonly SchemaIssue[] }
      | Promise<
          | { readonly value: Output; readonly issues?: undefined }
          | { readonly issues: readonly SchemaIssue[] }
        >
    readonly types?: { readonly input: Input; readonly output: Output } | undefined
  }
}

export type UseFormDraftOptions<V> = {
  key: string
  version: number
  schema: StandardSchemaV1<unknown, V>
  owner: string | null
}

export type UseFormDraftResult = { status: 'none' | 'restored'; clear(): void }

/** `actions` slot: max 5, one `primary` = submit. `icon` draws before the label. */
export type FormAction = {
  label: string
  icon?: IconComponent
  onClick?: () => void
  primary?: boolean
}

export type FormFooterProps = {
  form: FormLike<unknown>
  actions: readonly FormAction[]
}

/** What `toSubmitErrors(save)` resolves to for the form's `onSubmitAsync`. */
export type SubmitErrors = { form?: string; fields?: Record<string, string> }

/** Return of `toSubmitErrors(save)`. */
export type ToSubmitErrors<V> = (a: { value: V }) => Promise<SubmitErrors | undefined>
