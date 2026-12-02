/**
 * basalt-ui's semantic-release plugin (.releaserc.json), in place of the stock commit analyzer and
 * notes generator:
 *
 *   analyzeCommits  the stock analyzer over the commits that touch packages/basalt-ui only
 *   generateNotes   releases/next.md as written, its `# title` line moved onto the version heading,
 *                   then the package's commit list, collapsed (a major links the comparison instead)
 *   prepare         releases/next.md -> releases/<version>.md, next.md left empty
 *
 * `bun scripts/release-plugin.ts notes <version> [last-tag]` prints what generateNotes would publish
 * for the checked-out commit (scripts/release.sh). The notes are written before the release by
 * .claude/skills/release-notes.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { analyzeCommits as analyzeConventionalCommits } from '@semantic-release/commit-analyzer'

export const PACKAGE_PATH = 'packages/basalt-ui'
const RELEASES = `${PACKAGE_PATH}/releases`
const REPO_URL = 'https://github.com/jkrumm/basalt-ui'
/** GitHub refuses a release body over 125,000 characters; the list stops well before it. */
const LIST_LIMIT = 60_000

export type Commit = { hash: string; subject: string }

type Context = {
  cwd: string
  commits: { hash: string }[]
  lastRelease?: { gitHead?: string; gitTag?: string }
  nextRelease: { version: string }
  logger: { log: (...args: unknown[]) => void }
}

/** The commits after `from` that touch the package, newest first; release commits left out. */
export function packageCommits(cwd: string, from?: string): Commit[] {
  const range = from ? `${from}..HEAD` : 'HEAD'
  return execFileSync('git', ['log', '--format=%H%x09%s', range, '--', PACKAGE_PATH], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [hash = '', ...subject] = line.split('\t')
      return { hash, subject: subject.join('\t') }
    })
    .filter(({ subject }) => !/^chore: release \d/.test(subject))
}

/** The text a reader sees: the notes file without its comments. */
function noteBody(path: string): string {
  if (!existsSync(path)) return ''
  return readFileSync(path, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim()
}

/**
 * next.md, or the versioned file `prepare` moved it to: semantic-release generates the notes a second
 * time after the release commit, and that second text is the GitHub release body. A first line
 * `# <title>` is the release's title, split off the body.
 */
function releaseNotes(cwd: string, version: string): { title?: string; body: string } {
  const notes =
    noteBody(join(cwd, RELEASES, 'next.md')) || noteBody(join(cwd, RELEASES, `${version}.md`))
  const titled = /^# (.+)\n?/.exec(notes)
  const body = (titled ? notes.slice(titled[0].length) : notes).trim()
  if (!body) {
    throw new Error(
      `${RELEASES}/next.md is missing or empty: write the release notes first (.claude/skills/release-notes/SKILL.md).`,
    )
  }
  return { title: titled?.[1]?.trim(), body }
}

/** A subject as list text: no HTML and no `@name` mention outside its code spans. */
const escapeSubject = (subject: string): string =>
  subject
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 ? part : part.replace(/</g, '&lt;').replace(/@[\w/-]+/g, (name) => `\`${name}\``),
    )
    .join('')

/** A major's list runs to thousands of commits: its body links the comparison instead of listing them. */
function commitList(commits: Commit[], compare: string, major: boolean): string {
  if (commits.length === 0) return ''
  if (major) return `${commits.length} commits to ${PACKAGE_PATH}: [full comparison](${compare})`
  const lines: string[] = []
  let size = 0
  for (const { hash, subject } of commits) {
    const line = `* ${escapeSubject(subject)} ([${hash.slice(0, 7)}](${REPO_URL}/commit/${hash}))`
    size += line.length + 1
    if (size > LIST_LIMIT) break
    lines.push(line)
  }
  const rest = commits.length - lines.length
  if (rest > 0) lines.push(`* and ${rest} older commits: [full comparison](${compare})`)
  const summary = `${commits.length} commits to ${PACKAGE_PATH}`
  return ['<details>', `<summary>${summary}</summary>`, '', ...lines, '', '</details>'].join('\n')
}

/**
 * The release body: a version heading (with the notes' title after the day), the written notes, the
 * collapsed commit list (a major links it). `releaseNameTemplate` in .releaserc.json names the GitHub
 * release from that heading.
 */
export function renderNotes({
  cwd,
  version,
  previousTag,
  from = previousTag,
  date = new Date().toISOString().slice(0, 10),
}: {
  cwd: string
  version: string
  previousTag?: string
  from?: string
  date?: string
}): string {
  const tag = `v${version}`
  const compare = previousTag
    ? `${REPO_URL}/compare/${previousTag}...${tag}`
    : `${REPO_URL}/commits/${tag}`
  const { title, body: notes } = releaseNotes(cwd, version)
  const body = notes
    // a relative MIGRATING.md link (bare, or `../` from releases/) resolves nowhere in a GitHub release
    .replace(
      /\]\((?:\.\.\/)?MIGRATING\.md/g,
      `](${REPO_URL}/blob/${tag}/${PACKAGE_PATH}/MIGRATING.md`,
    )
    // oxfmt writes `-` bullets; the changelog and the site's reader of it use `*`
    .replace(/^- /gm, '* ')
  const heading = `## [${version}](${compare}) (${date})${title ? ` — ${title}` : ''}`
  const major = /^\d+\.0\.0$/.test(version)
  return [heading, body, commitList(packageCommits(cwd, from), compare, major)]
    .filter(Boolean)
    .join('\n\n')
}

export async function analyzeCommits(pluginConfig: object, context: Context): Promise<unknown> {
  const touched = new Set(
    packageCommits(context.cwd, context.lastRelease?.gitHead).map(({ hash }) => hash),
  )
  const commits = context.commits.filter(({ hash }) => touched.has(hash))
  context.logger.log(`${commits.length} of ${context.commits.length} commits touch ${PACKAGE_PATH}`)
  return analyzeConventionalCommits(pluginConfig, { ...context, commits })
}

export function generateNotes(_pluginConfig: object, context: Context): string {
  return renderNotes({
    cwd: context.cwd,
    version: context.nextRelease.version,
    previousTag: context.lastRelease?.gitTag,
    from: context.lastRelease?.gitHead,
  })
}

export function prepare(_pluginConfig: object, context: Context): void {
  const next = join(context.cwd, RELEASES, 'next.md')
  const notes = noteBody(next)
  if (!notes) throw new Error(`${RELEASES}/next.md is empty: nothing to file under this version.`)
  writeFileSync(join(context.cwd, RELEASES, `${context.nextRelease.version}.md`), `${notes}\n`)
  writeFileSync(next, '')
}

if (import.meta.main) {
  const [command, version, previousTag] = process.argv.slice(2)
  if (command !== 'notes' || !version) {
    console.error('usage: bun scripts/release-plugin.ts notes <version> [last-tag]')
    process.exit(2)
  }
  const cwd = join(import.meta.dirname, '..')
  console.log(renderNotes({ cwd, version, previousTag: previousTag || undefined }))
}
