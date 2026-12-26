import type { BasaltMessages } from './index'
import type { Format } from '../format'

/**
 * The strings the shared primitives (`basalt-ui/ui/*`) print themselves; `base.spinner.loading`
 * names a `Spinner`, `base.infoHint.label` names an `InfoHint` glyph after its word,
 * `base.password.show` and `base.password.hide` name a `PasswordInput`'s reveal button,
 * `base.otp.character` one box of a `OneTimeCode`, `base.matrix.all`, `base.matrix.allForRow` and
 * `base.matrix.allForColumn` the toggles of a `CheckboxMatrix`,
 * `base.popup.menu`, `base.popup.tooltip` and `base.popup.list` the landmark around an open menu,
 * tooltip or option list, and `base.popup.list` also names the dialog a searchable `Select` or a
 * `ModelPicker` opens. A `CopyButton`, a chip's remove
 * button and the `SwatchPicker` panel read `common.*` (`common.copyNamed` orders a `CopyButton`'s name).
 */
export type BaseMessages = Record<
  | 'base.spinner.loading'
  | 'base.password.show'
  | 'base.password.hide'
  | 'base.matrix.all'
  | 'base.popup.menu'
  | 'base.popup.tooltip'
  | 'base.popup.list',
  string
> &
  Record<
    'base.infoHint.label' | 'base.matrix.allForRow' | 'base.matrix.allForColumn',
    (f: Format, term: string) => string
  > &
  Record<'base.otp.character', (f: Format, index: number, length: number) => string>

export const base = {
  'base.spinner.loading': 'Loading',
  'base.password.show': 'Show password',
  'base.password.hide': 'Hide password',
  'base.infoHint.label': (_f, term) => `What ${term} means`,
  'base.otp.character': (_f, index, length) => `Character ${index} of ${length}`,
  'base.matrix.all': 'All',
  'base.popup.menu': 'Menu popup',
  'base.popup.tooltip': 'Tooltip',
  'base.popup.list': 'List popup',
  'base.matrix.allForRow': (_f, row) => `All for ${row}`,
  'base.matrix.allForColumn': (_f, column) => `${column} for every row`,
} satisfies Partial<BasaltMessages>
