/**
 * Check 15: the waivers that should be gone. A comment that names `upstream:<id>` (a waiver's
 * reason, a workaround's note, a DESIGN.md deviation) is matched against the `<!-- upstream: … -->`
 * marks of the installed package's CHANGELOG.md: fixed in the installed release it is named in a
 * pass line, from the next release on it fails. A waiver that suppresses no finding is stale and
 * fails at once, as it does in `lint`.
 */
import { spawnSync } from 'node:child_process'

import { upstreamIds } from '../../lint/upstream'
import { readFrameworkVersion } from '../index'
import { presetProblems, rootFiles as lintFiles, scan } from '../lint/engine'
import { designPath } from '../manifest'
import {
  compareVersions,
  fail,
  filesUnder,
  need,
  pass,
  readText,
  rootsOf,
  SKIPPED_DIRS,
  Skip,
} from './types'
import type { Check, Ctx } from './types'

const SOURCE = /\.(?:[cm]?[jt]sx?|css|scss|astro|mdx|html|vue|svelte)$/
const HEADING = /^#{1,2} \[(\d+\.\d+\.\d+)\]/
const RELEASE_MARK = /<!-- upstream: ([\d ]+?) -->/g
const COMMENT = /\/\/|\/\*|<!--|^\s*\*/
const DIRECTIVE = /(?:oxlint|eslint|stylelint)-disable/
const STALE = new Set(['oxlint/unused-directive', 'stylelint/--report-needless-disables'])

/** Issue id -> the first release whose notes name it. */
export function releasedFixes(changelog: string): Map<number, string> {
  const fixes = new Map<number, string>()
  let version: string | undefined
  for (const line of changelog.split('\n')) {
    version = HEADING.exec(line)?.[1] ?? version
    if (version === undefined) continue
    for (const [, ids = ''] of line.matchAll(RELEASE_MARK)) {
      for (const id of ids.split(' ').filter(Boolean).map(Number)) {
        const seen = fixes.get(id)
        if (seen === undefined || compareVersions(version, seen) < 0) fixes.set(id, version)
      }
    }
  }
  return fixes
}

export type Marker = { file: string; line: number; id: number }

/** The `upstream:<id>` marks of one file: in a comment, or on any line of a Markdown file. */
export function markersOf(file: string, text: string): Marker[] {
  return text.split('\n').flatMap((source, index) => {
    const at = source.indexOf('upstream:')
    if (at === -1) return []
    if (!file.endsWith('.md') && !COMMENT.test(source.slice(0, at))) return []
    return upstreamIds(source).map((id) => ({ file, line: index + 1, id }))
  })
}

/** Markers split by the release that fixed them: before the installed one, or the installed one. */
export function fixedMarkers(
  markers: readonly Marker[],
  fixes: ReadonlyMap<number, string>,
  installed: string,
): { past: string[]; current: string[] } {
  const past: string[] = []
  const current: string[] = []
  for (const { file, line, id } of markers) {
    const version = fixes.get(id)
    if (version === undefined || compareVersions(version, installed) > 0) continue
    const text = `fixed in ${version}: drop the waiver at ${file}:${line} (upstream:${id})`
    ;(compareVersions(version, installed) < 0 ? past : current).push(text)
  }
  return { past, current }
}

/** The app's own source: what git tracks or would track, else every file under the install. */
function sources(root: string): string[] {
  const run = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (run.status !== 0) return filesUnder(root, '.', SOURCE)
  return run.stdout
    .split('\n')
    .filter((f) => SOURCE.test(f) && !f.split('/').some((part) => SKIPPED_DIRS.has(part)))
}

/** The waivers that suppress nothing, found by the scanners `lint` runs, over the files that hold one. */
function staleWaivers(ctx: Ctx): string[] {
  const manifest = need(ctx)
  const project = { root: ctx.root, manifest, roots: rootsOf(manifest) }
  const files = lintFiles(project).filter(
    // A generator's file-level header is nobody's waiver.
    (f) => !/\.gen\.[^/]+$/.test(f) && DIRECTIVE.test(readText(ctx.root, f) ?? ''),
  )
  if (files.length === 0) return []
  const unloaded = presetProblems(project, files)
  if (unloaded.length > 0) throw new Skip(unloaded.join('; '))
  return scan(project, files)
    .filter((f) => STALE.has(f.id))
    .map((f) => `stale: the waiver at ${f.file}:${f.line} suppresses nothing, drop it`)
}

const check15: Check = {
  id: 15,
  name: 'waivers',
  run: (ctx) => {
    const manifest = need(ctx)
    const files = new Set([...sources(ctx.root), designPath(manifest)])
    const markers = [...files].flatMap((file) => markersOf(file, readText(ctx.root, file) ?? ''))
    let fixed = { past: [] as string[], current: [] as string[] }
    if (markers.length > 0) {
      const changelog = readText(ctx.pkgRoot, 'CHANGELOG.md')
      if (changelog === null) throw new Skip('the installed basalt-ui has no CHANGELOG.md')
      fixed = fixedMarkers(markers, releasedFixes(changelog), readFrameworkVersion(ctx.pkgRoot))
    }
    const advice = fixed.current.map((line) => `${line}, a failure from the next release`)
    let stale: string[]
    try {
      stale = staleWaivers(ctx)
    } catch (error) {
      // A scanner that cannot run hides no fixed waiver: those are read from text.
      if (fixed.past.length === 0) throw error
      stale = [`stale waivers not checked: ${(error as Error).message}`]
    }
    const failing = [...fixed.past, ...stale]
    if (failing.length > 0) return fail([...failing, ...advice].join('; '))
    return pass(
      advice.length > 0
        ? advice.join('; ')
        : 'no waiver is stale, and none cites an Issue an installed release fixed',
    )
  },
}

export const upstreamChecks: Check[] = [check15]
