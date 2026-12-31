/**
 * Tarball parity — the authoritative half of the check in src/cli/tarball-parity.test.ts.
 * Reads a `tar -tzf` listing of the packed artifact (path passed as argv[2]) and asserts that every
 * shipped file `sync` renders from (`shippedSources`: each profile's agent files, the AGENTS block and
 * hook templates, the lint presets) is present in the tarball, plus every bin entry, asset export and the platform map with its schema.
 * Run by scripts/pack-test.sh after `bun pm pack`.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { shippedSources } = await import(new URL('../dist/cli/index.js', import.meta.url))

const listPath = process.argv[2]
if (!listPath) {
  console.error('usage: node check-tarball-parity.mjs <tar-listing-file>')
  process.exit(2)
}
const entries = new Set(
  readFileSync(listPath, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean),
)

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const sources = shippedSources(fileURLToPath(new URL('..', import.meta.url)))
const binPaths = Object.values(pkg.bin ?? {}).map((p) => p.replace(/^\.\//, ''))

/**
 * Non-JS asset exports (`./tailwind.css`, `./tokens.css`, `./llms.txt`) — string-valued entries in the
 * exports map, pointing at a literal file. Unlike the JS subpaths they have no `import` condition
 * for export-surface.mjs to load, and publint validates the MAP rather than the artifact, so a file
 * missing from `files` would resolve to nothing at install time with every other gate green. Wildcard
 * entries (`./configs/*`) are skipped — there is no single path to assert.
 */
const assetPaths = Object.values(pkg.exports ?? {})
  .filter((v) => typeof v === 'string' && !v.includes('*'))
  .map((p) => p.replace(/^\.\//, ''))

/** Read from the installed package by path: the platform map and the schema that says what it holds. */
const dataPaths = ['platforms.json', 'platforms.schema.json']

const missing = [...sources, ...binPaths, ...assetPaths, ...dataPaths].filter(
  (s) => !entries.has(`package/${s}`),
)
if (missing.length > 0) {
  console.error(
    `MISSING in tarball (CLI-read sources / bin / asset exports / platform map):\n  ${missing.join('\n  ')}`,
  )
  process.exit(1)
}
console.log(
  `tarball parity OK (${sources.length} CLI-read sources + ${binPaths.length} bin + ${assetPaths.length} asset exports + ${dataPaths.length} platform map files present)`,
)
