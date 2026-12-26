#!/usr/bin/env node
/**
 * Tarball assertion for the generated llms.txt (it is no longer committed, so there is no file to
 * diff): every key of the packed `package.json` `exports` map must have its `## basalt-ui<subpath>`
 * heading in the packed llms.txt. A subpath that ships without a section is invisible to an agent
 * reading the file.
 *
 * Also: the version llms.txt states (its `# basalt-ui v…` header and its `Version:` line) must be the packed
 * package.json version, so a file generated before a bump cannot ship.
 *
 * Usage: node scripts/gen-llms-assert.mjs <llms.txt> <package.json>
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/**
 * One message per stated version that is not the package's version; one message when none is stated.
 */
export function versionProblems(llmsText, version) {
  const stated = [
    ...llmsText.matchAll(/^# basalt-ui v(\S+)$/gm),
    ...llmsText.matchAll(/^Version: (\S+)$/gm),
  ].map((m) => m[1])
  if (stated.length === 0) return [`llms.txt states no version (the package is ${version})`]
  return stated
    .filter((v) => v !== version)
    .map((v) => `llms.txt states ${v}, the package is ${version}`)
}

/** Subpaths of `exports` whose `## basalt-ui…` heading is absent from `llmsText`. */
export function missingSubpaths(llmsText, exportsMap) {
  const headings = new Set(llmsText.split('\n'))
  // A null key publishes nothing; the eject paths (`./core/<module>`) are one `./core/*` section.
  const keys = Object.entries(exportsMap)
    .filter(([, target]) => target !== null)
    .map(([key]) => (key.startsWith('./core/') ? './core/*' : key))
  return [...new Set(keys)]
    .map((key) => (key === '.' ? '## basalt-ui' : `## basalt-ui${key.slice(1)}`))
    .filter((heading) => !headings.has(heading))
}

// The URL form of the real path: a space or a symlink in it must not skip the check.
const entry = process.argv[1]
if (entry && existsSync(entry) && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
  const [llmsPath, pkgPath] = process.argv.slice(2)
  if (!llmsPath || !pkgPath) {
    console.error('usage: gen-llms-assert.mjs <llms.txt> <package.json>')
    process.exit(2)
  }
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  const llmsText = readFileSync(llmsPath, 'utf8')
  const missing = missingSubpaths(llmsText, pkg.exports ?? {})
  const stale = versionProblems(llmsText, pkg.version)
  for (const problem of stale) console.error(`stale llms.txt: ${problem}`)
  if (missing.length > 0) {
    console.error(`llms.txt in the tarball has no section for ${missing.length} export(s):`)
    for (const heading of missing) console.error(`  missing: ${heading}`)
  }
  if (missing.length > 0 || stale.length > 0) process.exit(1)
  console.log('llms.txt names every package.json export and states the package version')
}
