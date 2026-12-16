/**
 * `basalt-ui/controls` — the control tier (`docs/v3/concepts/controls-url-state.md`).
 *
 * Every control here renders at the `ctl` tier from the home that hosts it and owns its own
 * desktop/mobile swap in CSS (law C9).
 */

// Filters are data: `spec(handle, label, options?)` entries a `FilterSet` or a `ControlHome` renders.
export { FilterSet } from './filter-set'
export { ViewTabs } from './view-tabs'
export type { ViewTabsOption, ViewTabsProps } from './view-tabs'
export type {
  BuiltInForm,
  ControlBinding,
  ControlForm,
  ControlHomeProps,
  ControlKind,
  ControlKindContext,
  ControlSize,
  FilterOption,
  FilterScope,
  FilterSetProps,
  FormAction,
  FormFooterProps,
  SpecOptions,
  SubmitErrors,
  ToSubmitErrors,
  UseFormDraftOptions,
  UseFormDraftResult,
} from './contract'
export type { ControlsSlot, FormLike } from '../core/ports'

// v3 forms: `FormField` carries label, description and error by construction; `FormRow` lays fields out by container tier.
export { FormField } from './form-field'
export type { FormFieldProps } from './form-field'
export { useLocalControl } from './local-control'
export { FormRow } from './form-row'
export type { FormRowProps } from './form-row'
export { FormSection } from './form-section'
export type { FormSectionProps } from './form-section'
// Settings rows that hold no value: an action, a destructive action that asks for its name, an expandable list of rows.
export { FormActionRow, FormConfirmRow, FormGroupRow } from './settings-rows'
export type { FormActionRowProps, FormConfirmRowProps, FormGroupRowProps } from './settings-rows'
export type { FormFieldLayout } from './form-field'

// The reader's theme, accent, density and layout on <html>, applied at once and kept across reloads.
export { AppearanceSwitcher, useAppearance } from './appearance-switcher'
export type { AppearanceSwitcherProps } from './appearance-switcher'

// A multi-step form's step list: the current step marked, done steps reachable, folded when narrow.
export { Stepper } from './stepper'
export type { StepperProps, StepperStep } from './stepper'

// A multi-step create flow in a split dialog: a live preview beside the stepped form, ending on a review.
export { WizardDialog } from './wizard-dialog'
export type { WizardDialogProps, WizardForm, WizardStep } from './wizard-dialog'

// v3 forms, state side: the local draft, the save-error mapper and the action row (`FormLike` is structural; the form engine stays the app's).
export { useFormDraft } from './draft'
export { toSubmitErrors } from './submit'
export { FormFooter } from './form-footer'

// v3 control-view: the cue and the reset live in `ControlView` alone; `spec` is the data a home renders.
export { ControlView } from './control-view'
export { spec } from './spec'
export type { FilterSpec } from './contract'

// v3 control-home: the home decides the presentation; `filterSlot` is the typed channel into it.
export { ControlHome } from './control-home'
export { filterSlot } from './filter-slot'
export { toggleSlot } from './toggle-slot'
export { globalControls } from './globals'
export type { CustomControlHome } from './filter-slot'

// A control kind an app declares once, drawn by every home from its binding (`spec(..., { as: kind })`).
export { defineControlKind } from './control-kind'

// Counts per option over the rows the other filters keep: the facets of a spec, its tabs and its tiles.
export { facetCounts } from './facets'

// Previous, Today, next and a calendar: a view that steps through time by day, week or month.
export { DateStepper } from '../core/date-stepper'
export type { DateStepperProps, DateStepperUnit } from '../core/date-stepper'
