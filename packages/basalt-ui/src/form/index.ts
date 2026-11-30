/**
 * `basalt-ui/form` — basalt's form parts bound to TanStack Form through `createFormHook`.
 * Peers: `@tanstack/react-form` (optional). An app without it composes the same parts from
 * `basalt-ui/controls` by hand.
 */

export { createAppForm, useAppForm, withForm } from './hook'
export type {
  AppField,
  AppFormApi,
  FieldControl,
  FieldParts,
  SectionForm,
  UseAppForm,
  WithForm,
} from './hook'
export type { BoundFormFieldProps, FooterProps, FormProps } from './parts'
