import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings of `ui/select` and `ui/combobox`: `combobox.create` is the row a creatable combobox
 * adds for the typed text, `select.empty` and `select.error` are state rows of every option list; the
 * error takes the loader's own message, empty when it gave none. The loading row, the search
 * placeholders, a chip's remove button and the two hidden buttons that close an open combobox (Base UI
 * hardcodes English) read `common.*`.
 */
export type SelectMessages = Record<'select.empty', string> &
  Record<'combobox.create' | 'select.error', (f: Format, label: string) => string>

export const select = {
  'combobox.create': (_f, text) => `Create "${text}"`,
  'select.empty': 'No match',
  'select.error': (_f, cause) =>
    cause === ''
      ? 'The options did not load. Type again to retry.'
      : `The options did not load: ${cause}. Type again to retry.`,
} satisfies Partial<BasaltMessages>
