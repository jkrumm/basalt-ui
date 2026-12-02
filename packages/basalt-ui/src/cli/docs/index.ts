/**
 * `basalt-ui docs <name>` and `basalt-ui parts [--json]`: the part docs this package ships. docs/
 * ships in the tarball, so both read the installed package the CLI runs from. Lookup and frontmatter
 * live in ./catalog.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { findManifestAbove } from '../install-root'
import { MANIFEST_PATH, readManifest } from '../manifest'
import { findDoc, isPathQuery, nearNames, partDocs, readDocs } from './catalog'
import type { PartDoc } from './catalog'

export function docs(flags: readonly string[], pkgRoot: string): number {
  const [query, ...extra] = flags
  if (query === undefined || extra.length > 0) {
    console.error(
      'basalt-ui docs: name one part, its file stem or recipes/<stem>. See `basalt-ui parts`.',
    )
    return 1
  }
  if (isPathQuery(query)) {
    console.error(
      `basalt-ui docs: '${query}' is a path. Name a part (StatCard), its file stem (stat-card) or recipes/<stem>.`,
    )
    return 1
  }
  const all = readDocs(pkgRoot)
  const hit = findDoc(all, query)
  if (hit === undefined) {
    const near = nearNames(all, query)
    const hint = near.length > 0 ? ` Nearest: ${near.join(', ')}.` : ''
    console.error(
      `basalt-ui docs: no doc named '${query}'.${hint} See \`basalt-ui parts\` for every part.`,
    )
    return 1
  }
  console.log(hit.text.replace(/\n$/, ''))
  return 0
}

/** The parts `basalt-ui/static` re-exports from another subpath: a site imports them from `static`. */
const STATIC_REEXPORTS: ReadonlySet<string> = new Set(['Prose'])

/** True when every root the manifest at or above `cwd` declares is a `site`. */
function isSiteInstall(cwd: string): boolean {
  const root = existsSync(resolve(cwd, MANIFEST_PATH)) ? cwd : findManifestAbove(cwd)
  const read = root === null ? null : readManifest(root)
  if (read === null || 'error' in read) return false
  const profiles = Object.values(read.manifest.roots)
  return profiles.length > 0 && profiles.every((profile) => profile === 'site')
}

/** In a site install a re-exported part lists under `basalt-ui/static`, the subpath the site imports it from. */
const forSite = (list: PartDoc[]): PartDoc[] =>
  list.map((part) =>
    STATIC_REEXPORTS.has(part.name) ? { ...part, import: 'basalt-ui/static' } : part,
  )

export function parts(flags: readonly string[], pkgRoot: string, cwd?: string): number {
  const all = partDocs(readDocs(pkgRoot))
  const list = cwd !== undefined && isSiteInstall(cwd) ? forSite(all) : all
  if (flags.includes('--json')) {
    console.log(JSON.stringify(list, null, 2))
    return 0
  }
  for (const part of list) console.log(`${part.name}\t${part.import ?? ''}\t${part.useWhen}`)
  return 0
}
