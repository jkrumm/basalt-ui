/**
 * The sheets of an installed package that composes basalt-ui parts. `table-sheet.ts` and
 * `prose-sheet.ts` leave node_modules alone, and the dev server pre-bundles it, so `basalt()` reads
 * the package's files once (`installedConsumers`) and appends the sheets they need to the app module
 * that imports the package.
 */
import { withProseSheet } from './prose-sheet'
import { withTableSheet } from './table-sheet'

const RULES = [withTableSheet, withProseSheet] as const
const SHEET_IMPORT = /import '([^']+)';/

/** The sheets `basalt()` would add to a module with this code, were it the app's own. */
export function sheetsOf(code: string): string[] {
  return RULES.flatMap((rule) => {
    const next = rule(code, 'module.js')
    const sheet = next === null ? undefined : SHEET_IMPORT.exec(next.slice(code.length))?.[1]
    return sheet === undefined ? [] : [sheet]
  })
}

const SCRIPT_ID = /\.[cm]?[jt]sx?$/
export const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

/** An app module's import of the package or one of its subpaths. */
const importsPackage = (code: string, name: string): boolean =>
  new RegExp(
    `(?:\\bfrom\\s*|\\bimport\\s*\\(?\\s*)(['"])${escapeRegExp(name)}(?:/[^'"]*)?\\1`,
  ).test(code)

const importsSheet = (code: string, sheet: string): boolean =>
  new RegExp(`['"]${escapeRegExp(sheet)}(?:\\?[^'"]*)?['"]`).test(code)

/** The app module's code with the sheets of the packages it imports, or null when it needs none. */
export function withInstalledSheets(
  code: string,
  id: string,
  consumers: readonly { name: string; sheets: readonly string[] }[],
): string | null {
  if (id.includes('/node_modules/') || !SCRIPT_ID.test(id.split('?')[0] ?? id)) return null
  let next = code
  for (const { name, sheets } of consumers) {
    if (sheets.length === 0 || !importsPackage(code, name)) continue
    for (const sheet of sheets) {
      if (!importsSheet(next, sheet)) next += `\nimport '${sheet}';\n`
    }
  }
  return next === code ? null : next
}
