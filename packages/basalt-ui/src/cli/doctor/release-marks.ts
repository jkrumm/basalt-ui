/**
 * The `<!-- upstream: … -->` marks a release's notes carry and the `upstream:<id>` marks an app holds: the
 * reading doctor check 15 and the release's bump Issues (`scripts/bump-issues.ts`) share. A leaf: it reaches
 * nothing of the CLI's index, so a script can import it.
 */
import { upstreamIds } from '../../lint/upstream'
import { compareVersions } from './types'

const HEADING = /^#{1,2} \[(\d+\.\d+\.\d+)\]/
// Any separator a hand-written Issues value brings (`4586, 4625`, `#4586`): the ids are its digits.
const RELEASE_MARK = /<!-- upstream: (.*?) -->/g
// A `//` after a colon is a URL's, not a comment's.
const COMMENT = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<!:)\/\/[^\n]*/g

/** Issue id -> the first release whose notes name it. */
export function releasedFixes(changelog: string): Map<number, string> {
  const fixes = new Map<number, string>()
  let version: string | undefined
  for (const line of changelog.split('\n')) {
    version = HEADING.exec(line)?.[1] ?? version
    if (version === undefined) continue
    for (const [, ids = ''] of line.matchAll(RELEASE_MARK)) {
      for (const id of (ids.match(/\d+/g) ?? []).map(Number)) {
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
  if (!text.includes('upstream:')) return []
  const spans = file.endsWith('.md')
    ? [{ at: 0, text }]
    : [...text.matchAll(COMMENT)].map((m) => ({ at: m.index, text: m[0] }))
  return spans.flatMap((span) => {
    const first = text.slice(0, span.at).split('\n').length
    return span.text
      .split('\n')
      .flatMap((line, index) => upstreamIds(line).map((id) => ({ file, line: first + index, id })))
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
