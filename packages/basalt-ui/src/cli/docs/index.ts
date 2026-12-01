/**
 * `basalt-ui docs <name>` and `basalt-ui parts [--json]`: the part docs this package ships. docs/
 * ships in the tarball, so both read the installed package the CLI runs from. Lookup and frontmatter
 * live in ./catalog.
 */
import { findDoc, isPathQuery, nearNames, partDocs, readDocs } from './catalog'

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

export function parts(flags: readonly string[], pkgRoot: string): number {
  const list = partDocs(readDocs(pkgRoot))
  if (flags.includes('--json')) {
    console.log(JSON.stringify(list, null, 2))
    return 0
  }
  for (const part of list) console.log(`${part.name}\t${part.import ?? ''}\t${part.useWhen}`)
  return 0
}
