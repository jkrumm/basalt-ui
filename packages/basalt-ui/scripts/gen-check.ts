/**
 * The generated-file gates that read the source through a TypeScript program, in one process: `gen-docs --check`,
 * `gen-ui --check` and, with `--write-llms`, `llms.txt`. Apart they parse the tree three times. The phone tiers of
 * `table.css` (`gen-table-css.ts`) and the platform map (`gen-platforms.ts`) are held here too.
 *
 * Usage: bun packages/basalt-ui/scripts/gen-check.ts [--write-llms]
 */
import { readFileSync, writeFileSync } from 'node:fs'

import { checkDocs, generate, REAL_ROOTS } from './gen-docs'
import { checkPlatforms } from './gen-platforms'
import { checkTableCss, TABLE_SHEET } from './gen-table-css'
import { checkUi, REAL_ROOTS as UI_ROOTS } from './gen-ui'

const generated = generate(REAL_ROOTS)
const docs = checkDocs(REAL_ROOTS, generated)
for (const f of docs) console.error(`✖ gen-docs --check: ${f}`)
const ui = checkUi(UI_ROOTS)
for (const f of ui) console.error(`✖ gen-ui --check: ${f}`)
const table = checkTableCss(readFileSync(TABLE_SHEET, 'utf8'))
for (const f of table) console.error(`✖ gen-table-css: ${f}`)
const platforms = checkPlatforms()
for (const f of platforms) console.error(`✖ gen-platforms --check: ${f}`)
if (docs.length + ui.length + table.length + platforms.length > 0) process.exit(1)
console.log(
  `✓ gen-check: ${generated.docs.size} docs in sync, JSDoc gate green; gen-ui: 0 drift; table.css and platforms.md in sync`,
)

if (process.argv.includes('--write-llms')) {
  // Imported last: the module reads the tree as it loads.
  const { generateLlmsTxt, outPath } = await import('./gen-llms')
  writeFileSync(outPath, generateLlmsTxt(), 'utf8')
  console.log(`wrote ${outPath}`)
}
