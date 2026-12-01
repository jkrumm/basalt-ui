import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * `ui/file-upload`'s strings: the drop zone's two lines, the replace and browse words, and the
 * one-line reasons a file is refused. Sentences that join a count, a size and a limit are one function
 * each, so a pack reorders them whole.
 *
 * - `upload.dropOr(action)`, `upload.dropOneOr(action)`: the drop zone's line, `action` the browse word;
 * - `upload.limits(type, size, each, count)`: "PDF, up to 5 MB each, 3 at most", the limits line, joined;
 * - `upload.onlyCount(n)`: "Only 3 files can be added.";
 * - `upload.notAccepted(name, type)`: a refused file, `type` the accepted kinds ('' for none);
 * - `upload.fileKind(kind)`, `upload.typeList(types)`: a wildcard MIME kind (`image`) as words, and
 *   the accepted types as one list ("PDF, PNG or JPEG").
 */
export type UploadMessages = Record<'upload.browse' | 'upload.replace', string> &
  Record<'upload.dropOr' | 'upload.dropOneOr', (f: Format, action: string) => string> &
  Record<
    'upload.limits',
    (
      f: Format,
      type: string,
      size: string | undefined,
      each: boolean,
      count: number | undefined,
    ) => string
  > &
  Record<'upload.onlyCount', (f: Format, n: number) => string> &
  Record<'upload.notAccepted', (f: Format, name: string, type: string) => string> &
  Record<'upload.overSize', (f: Format, name: string, size: string) => string> &
  Record<'upload.fileKind', (f: Format, kind: string) => string> &
  Record<'upload.typeList', (f: Format, ...types: string[]) => string>

export const upload = {
  'upload.browse': 'browse',
  'upload.replace': 'Replace file',
  'upload.dropOr': (_f, action) => `Drop files here or ${action}`,
  'upload.dropOneOr': (_f, action) => `Drop a file here or ${action}`,
  'upload.limits': (f, type, size, each, count) => {
    const parts = [type]
    if (size !== undefined) parts.push(`up to ${size}${each ? ' each' : ''}`)
    if (count !== undefined)
      parts.push(
        f.plural(count) === 'one'
          ? `${f.number(count)} file at most`
          : `${f.number(count)} files at most`,
      )
    return parts.filter((part) => part !== '').join(', ')
  },
  'upload.onlyCount': (f, n) =>
    `Only ${f.number(n)} ${f.plural(n) === 'one' ? 'file' : 'files'} can be added.`,
  'upload.notAccepted': (_f, name, type) =>
    type === '' ? `${name} is not an accepted type.` : `${name} is not an accepted type (${type}).`,
  'upload.overSize': (_f, name, size) => `${name} is over ${size}.`,
  'upload.fileKind': (_f, kind) => `${kind} files`,
  'upload.typeList': (_f, ...types) => `${types.slice(0, -1).join(', ')} or ${types.at(-1)}`,
} satisfies Partial<BasaltMessages>
