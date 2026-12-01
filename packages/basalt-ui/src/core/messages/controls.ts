import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings of `ControlView` and the kind renderers. Keys carry the area prefix (`controls.`),
 * which the coverage test holds. The words every control shares (Local, Use global, Clear, Any, Back,
 * Edit, Previous, Next, Today, Compact, Comfortable, Layout, and the named forms "Reset X to global",
 * "Overrides global: X" and "Edit X") are `common.*`.
 *
 * - `controls.continue`, `controls.review`, `controls.reviewHelp`: a wizard step's primary, its last step and that step's help line;
 * - `controls.preview`: the name of a wizard's preview pane;
 * - `controls.stepper.*`: the buttons of `DateStepper` that `common` does not name;
 * - `controls.appearance.*`: the rows, options and reset of `AppearanceSwitcher`, and
 *   `controls.appearance.accentName(name)` an accent swatch's name.
 */
export type ControlsMessages = Record<
  | 'controls.continue'
  | 'controls.review'
  | 'controls.reviewHelp'
  | 'controls.preview'
  | 'controls.appearance.scheme'
  | 'controls.appearance.light'
  | 'controls.appearance.dark'
  | 'controls.appearance.system'
  | 'controls.appearance.accent'
  | 'controls.appearance.density'
  | 'controls.appearance.denseHelp'
  | 'controls.appearance.normal'
  | 'controls.appearance.normalHelp'
  | 'controls.appearance.comfortableHelp'
  | 'controls.appearance.panel'
  | 'controls.appearance.panelHelp'
  | 'controls.appearance.flush'
  | 'controls.appearance.flushHelp'
  | 'controls.appearance.reset',
  string
> &
  Record<'controls.appearance.accentName', (f: Format, name: string) => string> &
  Record<'controls.rangeFrom', (f: Format, name: string) => string> &
  Record<'controls.rangeTo', (f: Format, name: string) => string> &
  Record<'controls.typeToConfirm', (f: Format, word: string) => string> &
  Record<'controls.stepOf', (f: Format, n: number, total: number) => string> &
  Record<'controls.statusDone', string> &
  Record<'controls.statusCurrent', string> &
  Record<'controls.statusUpcoming', string> &
  Record<'controls.stepperProgress', string> &
  Record<'controls.submitFailed', string>

export const controls = {
  'controls.continue': 'Continue',
  'controls.review': 'Review',
  'controls.reviewHelp': 'Check every answer, or go back to change one.',
  'controls.preview': 'Preview',
  'controls.appearance.scheme': 'Theme',
  'controls.appearance.light': 'Light',
  'controls.appearance.dark': 'Dark',
  'controls.appearance.system': 'System',
  'controls.appearance.accent': 'Accent color',
  'controls.appearance.density': 'Density',
  'controls.appearance.denseHelp': '28 px controls, the most rows.',
  'controls.appearance.normal': 'Regular',
  'controls.appearance.normalHelp': '32 px controls.',
  'controls.appearance.comfortableHelp': '40 px controls, room to tap.',
  'controls.appearance.panel': 'Inset',
  'controls.appearance.panelHelp': 'The page sits on a rounded panel.',
  'controls.appearance.flush': 'Edge to edge',
  'controls.appearance.flushHelp': 'The page meets the window. Phones always do.',
  'controls.appearance.reset': 'Reset appearance',
  'controls.appearance.accentName': (_f, name) =>
    String(name).charAt(0).toUpperCase() + String(name).slice(1),
  'controls.rangeFrom': (_f, name) => `${name}: from`,
  'controls.rangeTo': (_f, name) => `${name}: to`,
  'controls.typeToConfirm': (_f, word) => `Type ${word} to confirm`,
  'controls.stepOf': (f, n, total) => `Step ${f.number(n)} of ${f.number(total)}`,
  'controls.statusDone': 'done',
  'controls.statusCurrent': 'current step',
  'controls.statusUpcoming': 'not started',
  'controls.stepperProgress': 'Progress',
  'controls.submitFailed': 'The request failed. Try again.',
} satisfies Partial<BasaltMessages>
