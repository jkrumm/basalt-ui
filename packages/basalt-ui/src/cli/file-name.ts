import { realpathSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const posix = (path: string): string => path.replaceAll('\\', '/')

/**
 * A tool's name for a file as a root-relative path. A JetBrains terminal makes oxlint name each file
 * as a `file:` URL with symlinks resolved, so both sides are resolved before the relative path is taken.
 * Any other name is returned as it is.
 */
export function rootRelative(root: string, filename: string): string {
  if (!filename.startsWith('file:')) return posix(filename)
  return posix(relative(realpathSync(root), realpathSync(fileURLToPath(filename))))
}
