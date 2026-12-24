/**
 * `basalt-ui docs <name>` and `basalt-ui parts [--json]`: the part docs this package ships. docs/
 * ships in the tarball, so both read the installed package the CLI runs from. Lookup and frontmatter
 * live in ./catalog.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { findManifestAbove } from '../install-root'
import { isSiteManifest, MANIFEST_PATH, readManifest } from '../manifest'
import { findDoc, isPathQuery, nearNames, partDocs, readDocs } from './catalog'
import type { DocFile, PartDoc } from './catalog'
import { declaredTypeNames, describeType, signatureOf } from './types'

export function docs(flags: readonly string[], pkgRoot: string): number {
  const [query, ...extra] = flags
  if (query === undefined || extra.length > 0) {
    console.error(
      'basalt-ui docs: name one part, a type a signature names, its file stem or recipes/<stem>. See `basalt-ui parts`.',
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
  const forced = query.startsWith(TYPE_PREFIX)
  const asked = forced ? query.slice(TYPE_PREFIX.length) : query
  const declared = declaredTypeNames(pkgRoot)
  const name = declared.includes(asked)
    ? asked
    : (declared.find((n) => n.toLowerCase() === asked.toLowerCase()) ?? asked)
  const hit = forced ? undefined : findDoc(all, query)
  if (hit !== undefined) {
    console.log(hit.text.replace(/\n$/, ''))
    // A part wins over a type of the same name; the answer still says the type exists.
    const alsoType =
      !signatureOf(hit.text).startsWith(`type ${name}`) &&
      !signatureOf(hit.text).startsWith(`interface ${name}`) &&
      describeType(pkgRoot, all, name) !== undefined
    if (alsoType) {
      console.log(
        `\nA type named \`${name}\` exists too: \`basalt-ui docs ${TYPE_PREFIX}${name}\`.`,
      )
    }
    return 0
  }
  const type = describeType(pkgRoot, all, name)
  if (type !== undefined) {
    console.log(type)
    return 0
  }
  const nearParts = forced ? [] : nearNames(all, name)
  const nearTypes = nearNames(declared.map(typeNameAsDoc), name)
  const hint = [
    nearParts.length > 0 ? ` Nearest parts: ${nearParts.join(', ')}.` : '',
    nearTypes.length > 0 ? ` Nearest types: ${nearTypes.join(', ')}.` : '',
  ].join('')
  console.error(
    `basalt-ui docs: no doc or type named '${name}'.${hint} See \`basalt-ui parts\` for every part.`,
  )
  return 1
}

/** `docs type:<Name>` asks for the type even where a part has the name. */
const TYPE_PREFIX = 'type:'

const typeNameAsDoc = (name: string): DocFile => ({
  name,
  stem: name,
  doc: '',
  recipe: false,
  text: '',
  front: new Map(),
})

/** The parts `basalt-ui/static` re-exports from another subpath: a site imports them from `static`. */
const STATIC_REEXPORTS: ReadonlySet<string> = new Set(['Prose'])

/** True when every root the manifest at or above `cwd` declares is a `site`. */
function isSiteInstall(cwd: string): boolean {
  const root = existsSync(resolve(cwd, MANIFEST_PATH)) ? cwd : findManifestAbove(cwd)
  const read = root === null ? null : readManifest(root)
  if (read === null || 'error' in read) return false
  return isSiteManifest(read.manifest)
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
