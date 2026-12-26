import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * `DiffView`'s strings: the one line it prints for a file it does not draw, the count of folded lines
 * and the marker of a missing final newline. `diff.unmodified` is an ICU message, not a function: the
 * diff renderer counts and formats it itself, in the provider's locale.
 *
 * - `diff.file`: the name of a file the patch does not name;
 * - `diff.binary(name)`, `diff.empty(name)`, `diff.tooLarge(name, size)`;
 * - `diff.renamed(from, to)`: a rename with no content change.
 */
export type DiffMessages = Record<
  'diff.unmodified' | 'diff.moreContext' | 'diff.noNewline' | 'diff.file',
  string
> &
  Record<'diff.binary' | 'diff.empty', (f: Format, name: string) => string> &
  Record<'diff.tooLarge', (f: Format, name: string, size: string) => string> &
  Record<'diff.renamed', (f: Format, from: string, to: string) => string>

export const diff = {
  'diff.binary': (_f, name) => `${name}: binary file, not shown.`,
  'diff.empty': (_f, name) => `${name}: no changes to show.`,
  'diff.tooLarge': (_f, name, size) => `${name}: the diff is ${size}, too large to show.`,
  'diff.renamed': (_f, from, to) => `Renamed from ${from} to ${to}, content unchanged.`,
  'diff.unmodified': '{count, plural, one {# unchanged line} other {# unchanged lines}}',
  'diff.moreContext': 'Unchanged lines not shown',
  'diff.noNewline': 'No newline at end of file',
  'diff.file': 'File',
} satisfies Partial<BasaltMessages>
