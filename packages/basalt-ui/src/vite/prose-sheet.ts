/**
 * The prose sheet `basalt()` adds to an app: a module that imports `Prose`, or `ArticleLayout` which
 * renders it, from `basalt-ui/page`, or `partView` from `basalt-ui/ai` (its text sits under
 * `.basalt-prose`), gets `import 'basalt-ui/prose.css'` appended, as `table-sheet.ts` does for the
 * table tiers, so the stock stylesheet styles `.basalt-prose` with no import of its own. Its own module so a bundle built
 * without Vite can call it; the quality matrix's `Bun.build` does not, its playground imports the sheet itself.
 */
const PAGE_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]basalt-ui\/page['"]/
const AI_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]basalt-ui\/ai['"]/
const PROSE_NAME = /\b(?:Prose|ArticleLayout)\b/
const PART_NAME = /\bpartView\b/
const PROSE_SHEET_IMPORT = /['"]basalt-ui\/prose\.css(?:\?[^'"]*)?['"]/
const PROSE_SHEET = "\nimport 'basalt-ui/prose.css';\n"
const SCRIPT_ID = /\.[cm]?[jt]sx?$/

/** The module's code with the prose sheet imported, or null when it needs no change. */
export function withProseSheet(code: string, id: string): string | null {
  if (id.includes('/node_modules/') || !SCRIPT_ID.test(id.split('?')[0] ?? id)) return null
  if (!rendersProse(code) || PROSE_SHEET_IMPORT.test(code)) return null
  return code + PROSE_SHEET
}

/** A page module naming Prose or ArticleLayout, or an ai module naming partView. */
function rendersProse(code: string): boolean {
  return (
    (PAGE_IMPORT.test(code) && PROSE_NAME.test(code)) ||
    (AI_IMPORT.test(code) && PART_NAME.test(code))
  )
}
