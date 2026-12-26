/**
 * What the unified text of one file is, read from its headers alone: a file that cannot or should not
 * be drawn gets one line, so the renderer is never loaded or fed for it.
 */

/** The largest patch drawn, in UTF-8 bytes. */
export const MAX_PATCH_BYTES = 200 * 1024

/** `name` is `''` where the patch names no file. */
export type PatchKind =
  | { kind: 'too-large'; name: string; bytes: number }
  | { kind: 'binary'; name: string }
  | { kind: 'empty'; name: string }
  | { kind: 'renamed'; from: string; to: string }
  | { kind: 'diff'; lines: number }

const HUNK = /^@@ /m
/** Hunk lines start with a space, `+`, `-` or `\\`, so these never match content. */
const BINARY = /^(?:Binary files .* differ|GIT binary patch)\r?$/m
/** A path as git prints it on a `rename` line: unquoted, without the tab before a timestamp. */
const written = (raw: string | undefined): string | undefined => {
  if (raw === undefined) return undefined
  const clean = raw
    .replace(/\t.*$/, '')
    .trim()
    .replace(/^"(.*)"$/, '$1')
  return clean === '' || clean === '/dev/null' ? undefined : clean
}

/** The same from a `---`, `+++` or `diff --git` line, which also names the `a/` or `b/` side. */
const path = (raw: string | undefined): string | undefined => written(raw)?.replace(/^[ab]\//, '')

function fileName(header: string): string {
  return (
    path(/^\+\+\+ (.*)$/m.exec(header)?.[1]) ??
    path(/^--- (.*)$/m.exec(header)?.[1]) ??
    written(/^rename to (.*)$/m.exec(header)?.[1]) ??
    path(/^diff --git .* ("?b\/.*)$/m.exec(header)?.[1]) ??
    ''
  )
}

/** The byte length, counted only when the character count leaves it open (1 to 3 bytes each). */
function overLimit(patch: string): number | undefined {
  if (patch.length * 3 <= MAX_PATCH_BYTES) return undefined
  const bytes = new TextEncoder().encode(patch).length
  return bytes > MAX_PATCH_BYTES ? bytes : undefined
}

export function patchKind(patch: string): PatchKind {
  const hunk = patch.search(HUNK)
  const header = hunk === -1 ? patch.slice(0, 4096) : patch.slice(0, hunk)
  const bytes = overLimit(patch)
  if (bytes !== undefined) return { kind: 'too-large', name: fileName(header), bytes }
  if (BINARY.test(header)) return { kind: 'binary', name: fileName(header) }
  if (hunk !== -1) return { kind: 'diff', lines: patch.split('\n').length }
  const from = written(/^rename from (.*)$/m.exec(header)?.[1])
  const to = written(/^rename to (.*)$/m.exec(header)?.[1])
  if (from !== undefined && to !== undefined) return { kind: 'renamed', from, to }
  return { kind: 'empty', name: fileName(header) }
}
