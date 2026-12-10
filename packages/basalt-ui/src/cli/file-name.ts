import { existsSync, realpathSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const posix = (path: string): string => path.replaceAll('\\', '/')

/** The real path of `path`; a missing tail (a file since deleted) resolves through its existing ancestor. */
function realPath(path: string): string {
  if (existsSync(path)) return realpathSync(path)
  const parent = dirname(path)
  return parent === path ? path : join(realPath(parent), basename(path))
}

/**
 * A tool's name for a file as a root-relative path. A JetBrains terminal makes oxlint name each file
 * as a `file:` URL with symlinks resolved, so both sides are resolved before the relative path is taken.
 * Any other name is returned as it is.
 */
export function rootRelative(root: string, filename: string): string {
  if (!filename.startsWith('file:')) return posix(filename)
  return posix(relative(realPath(root), realPath(fileURLToPath(filename))))
}
