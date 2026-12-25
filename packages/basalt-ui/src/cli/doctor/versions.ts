/**
 * Doctor's version notices: a sentence in AGENTS.md or under `docs/` that says the app is on a
 * basalt-ui version other than the installed one. A warning, never a failure, and deliberately
 * narrow: only wording about the current setup counts ("on basalt-ui 3.1.0", "basalt-ui 3.0.0 from
 * npm"), so history ("resolved in basalt-ui 3.1.0", "basalt-ui 3.0.0 was unpublished") stays quiet.
 */
import { relative, resolve } from 'node:path'

import { findBasaltInstall, findRepoRoot, readFrameworkVersion } from '../project'
import { AGENTS_FILE, agentsPath } from '../manifest'
import { filesUnder, readText } from './types'
import type { Ctx } from './types'

const VERSION = '`?v?(\\d+\\.\\d+(?:\\.\\d+)?(?:-[0-9A-Za-z.]*[0-9A-Za-z])?)(?![\\w])`?'
const NAME = '`?\\*{0,2}basalt-ui\\*{0,2}`?(?:\\s+version)?(?:\\s+|@)'

/** The two wordings that state the current setup. */
const CURRENT = [
  new RegExp(
    `(?<!\\b(?:was|were|been|moved|started)\\s(?:\\w+\\s)?)\\b(?:on|uses|using|use|runs|pins|pinned (?:to|at)|installs|built (?:on|with))\\s+${NAME}${VERSION}`,
    'gi',
  ),
  new RegExp(
    `${NAME}${VERSION}\\s*(?:\\(\\s*)?(?:from npm|exact pin|exactly pinned|is installed)`,
    'gi',
  ),
]

/** Files whose job is to name past versions. */
const HISTORY =
  /(?:^|\/)(?:archive|evidence|releases?|migrations?|changelogs?)(?:\/|$)|changelog|migrating/i
const DOC = /\.(?:md|mdx|ya?ml)$/i

/** The versions `line` states as the current one. */
function stated(line: string): string[] {
  return CURRENT.flatMap((pattern) =>
    [...line.matchAll(pattern)].map(([, version]) => version ?? ''),
  )
}

/** Whether `said` (`3.3` or `3.3.0`) names the installed version. */
const agrees = (said: string, installed: string): boolean =>
  said === installed || installed.startsWith(`${said}.`)

/** One line per stale sentence, `file:line` relative to the repo root. */
export function versionNotices(ctx: Ctx): string[] {
  const install = findBasaltInstall(ctx.root)
  const installed =
    install.dir === null
      ? readFrameworkVersion(ctx.pkgRoot)
      : readFrameworkVersion(resolve(ctx.root, install.dir))
  const repo = findRepoRoot(ctx.root)
  const agents = ctx.manifest === null ? AGENTS_FILE : agentsPath(ctx.manifest)
  const files = new Set(
    [repo, ctx.root].flatMap((base) => [
      resolve(base, AGENTS_FILE),
      ...filesUnder(base, 'docs', DOC).map((file) => resolve(base, file)),
    ]),
  )
  files.add(resolve(ctx.root, agents))
  return [...files].toSorted().flatMap((file) => {
    const rel = relative(repo, file).replaceAll('\\', '/')
    if (HISTORY.test(rel)) return []
    return (readText(repo, rel) ?? '').split('\n').flatMap((line, at) => {
      const said = stated(line).find((version) => !agrees(version, installed))
      return said === undefined
        ? []
        : [
            `${rel}:${at + 1} names basalt-ui ${said} as the current setup, ${installed} is installed: update the sentence or drop the version`,
          ]
    })
  })
}
