/**
 * The prose sheet `basalt()` adds to an app: a module that imports `Prose`, or `ArticleLayout` which
 * renders it, from `basalt-ui/page` gets `import 'basalt-ui/prose.css'` appended, as `table-sheet.ts` does for the table tiers, so the
 * stock stylesheet styles `.basalt-prose` with no import of its own. Its own module so a bundle built
 * without Vite can call it; the quality matrix's `Bun.build` does not, its playground imports the sheet itself.
 */
const PAGE_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]basalt-ui\/page['"]/
const PROSE_NAME = /\b(?:Prose|ArticleLayout)\b/
const PROSE_SHEET_IMPORT = /['"]basalt-ui\/prose\.css(?:\?[^'"]*)?['"]/
const PROSE_SHEET = "\nimport 'basalt-ui/prose.css';\n"
const SCRIPT_ID = /\.[cm]?[jt]sx?$/

/** The module's code with the prose sheet imported, or null when it needs no change. */
export function withProseSheet(code: string, id: string): string | null {
  if (id.includes('/node_modules/') || !SCRIPT_ID.test(id.split('?')[0] ?? id)) return null
  if (!PAGE_IMPORT.test(code) || !PROSE_NAME.test(code) || PROSE_SHEET_IMPORT.test(code))
    return null
  return code + PROSE_SHEET
}
