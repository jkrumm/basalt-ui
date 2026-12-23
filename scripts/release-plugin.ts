/**
 * basalt-ui's semantic-release plugin (.releaserc.json), in place of the stock commit analyzer and
 * notes generator:
 *
 *   analyzeCommits  the stock analyzer over the commits that touch packages/basalt-ui only
 *   generateNotes   the release's notes: `changie batch <version> --dry-run` over the fragments in
 *                   packages/basalt-ui/.changes/unreleased, or .changes/<version>.md once `prepare` wrote it
 *                   (semantic-release asks a second time after the release commit)
 *   prepare         `changie batch <version>` consumes the fragments into .changes/<version>.md,
 *                   `changie merge` rebuilds packages/basalt-ui/CHANGELOG.md; @semantic-release/git commits both
 *
 * semantic-release alone computes the version. A minor's or major's lead is .changes/unreleased/lead.md:
 * a first line `# <title>` (a major's; optional on a minor) moves onto the version heading, the rest
 * opens the entry. A real release with no fragment is refused, so is a minor with no lead, and so is a
 * patch while a lead is pending (the batch would spend it). semantic-release's dry run only warns, so a
 * preview of an unready release is no red check; scripts/release.sh renders the notes strictly after it
 * and stops there.
 *
 * `bun scripts/release-plugin.ts notes <version>` prints what generateNotes would publish for the
 * checked-out commit and changes nothing (scripts/release.sh). Fragments are written with each change
 * (docs/release.md).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { analyzeCommits as analyzeConventionalCommits } from '@semantic-release/commit-analyzer'

export const PACKAGE_PATH = 'packages/basalt-ui'
const REPO_URL = 'https://github.com/jkrumm/basalt-ui'
const CHANGES = `${PACKAGE_PATH}/.changes`
const UNRELEASED = `${CHANGES}/unreleased`
const LEAD = 'lead.md'
/** The lead without its title line; changie resolves --header-path inside the unreleased directory and consumes the file. */
const LEAD_TEXT = '.lead-text.md'

export type Commit = { hash: string; subject: string }

type Context = {
  cwd: string
  commits: { hash: string }[]
  lastRelease?: { gitHead?: string; gitTag?: string }
  nextRelease: { version: string }
  options?: { dryRun?: boolean }
  logger: { log: (...args: unknown[]) => void; warn?: (...args: unknown[]) => void }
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

/** The changie that bun installed at the version package.json pins; run from the repo root, where .changie.yaml is. */
function changie(cwd: string, args: string[]): string {
  return execFileSync(join(cwd, 'node_modules', '.bin', 'changie'), args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
}

function fragmentCount(cwd: string): number {
  const dir = join(cwd, UNRELEASED)
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.yaml')).length : 0
}

/** The lead's `# <title>` line and the text under it; either may be missing, and so may the lead. */
function readLead(cwd: string): { exists: boolean; title?: string; text: string } {
  const path = join(cwd, UNRELEASED, LEAD)
  if (!existsSync(path)) return { exists: false, text: '' }
  const lead = readFileSync(path, 'utf8').trim()
  const titled = /^# (.+)\n?/.exec(lead)
  return {
    exists: true,
    title: titled?.[1]?.trim() || undefined,
    text: (titled ? lead.slice(titled[0].length) : lead).trim(),
  }
}

const isMajor = (version: string): boolean => /^\d+\.0\.0$/.test(version)
const isMinor = (version: string): boolean => /^\d+\.[1-9]\d*\.0$/.test(version)
const isPatch = (version: string): boolean => !/^\d+\.\d+\.0$/.test(version)

/**
 * What would stop this version's notes from being built, or undefined when nothing does.
 */
function refusal(
  cwd: string,
  version: string,
): { kind: 'lead' | 'nolead' | 'empty'; message: string } | undefined {
  const lead = readLead(cwd)
  if (lead.exists && isPatch(version)) {
    return {
      kind: 'lead',
      message: `${UNRELEASED}/${LEAD} is pending and ${version} is a patch: the batch would spend the lead on it. Move the lead to the release that needs it.`,
    }
  }
  if (isMinor(version) && !lead.text) {
    return {
      kind: 'nolead',
      message: `no lead for a minor: write ${UNRELEASED}/${LEAD}, one to three sentences for the people who use the package (docs/release.md).`,
    }
  }
  if (fragmentCount(cwd) === 0 && !(isMajor(version) && lead.text)) {
    return {
      kind: 'empty',
      message: `no fragment in ${UNRELEASED}: a release needs one (bunx changie new, docs/release.md).`,
    }
  }
  return undefined
}

/** `changie batch <version>` with the lead's text as the header; its title is added to the version heading. */
function batch(
  cwd: string,
  version: string,
  extraArgs: string[],
): { notes: string; title?: string } {
  const { title, text } = readLead(cwd)
  const textPath = join(cwd, UNRELEASED, LEAD_TEXT)
  if (text) writeFileSync(textPath, `${text}\n`)
  try {
    const notes = changie(cwd, [
      'batch',
      version,
      ...extraArgs,
      ...(text ? ['--header-path', LEAD_TEXT] : []),
    ])
    return { notes, title }
  } finally {
    rmSync(textPath, { force: true })
  }
}

/** The title after the day on the first line, the version heading. */
function withTitle(notes: string, title: string | undefined): string {
  if (!title) return notes
  const [heading = '', ...rest] = notes.split('\n')
  return [`${heading.trimEnd()} — ${title}`, ...rest].join('\n')
}

/**
 * What a release publishes as its body: the entry `changie batch` builds from the fragments, or the
 * versioned file `prepare` already wrote. `dryRun` states whether a refusal is a warning (the return
 * value then names it) or an error.
 */
export function renderNotes({
  cwd,
  version,
  dryRun = true,
  warn = () => {},
}: {
  cwd: string
  version: string
  dryRun?: boolean
  warn?: (message: string) => void
}): string {
  const batched = join(cwd, CHANGES, `${version}.md`)
  const text = (() => {
    if (existsSync(batched)) return readFileSync(batched, 'utf8').trim()
    const reason = refusal(cwd, version)
    if (reason && !dryRun) throw new Error(reason.message)
    if (reason) {
      warn(reason.message)
      return `(${reason.message})`
    }
    const { notes, title } = batch(cwd, version, ['--dry-run'])
    return withTitle(notes.trim(), title)
  })()
  // a relative MIGRATING.md link resolves nowhere in a GitHub release; CHANGELOG.md keeps it relative
  return text.replace(
    /\]\((?:\.\.\/)?MIGRATING\.md/g,
    `](${REPO_URL}/blob/v${version}/${PACKAGE_PATH}/MIGRATING.md`,
  )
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
    dryRun: context.options?.dryRun === true,
    warn: (message) => context.logger.warn?.(message),
  })
}

export function prepare(_pluginConfig: object, context: Context): void {
  const { cwd, nextRelease } = context
  const reason = refusal(cwd, nextRelease.version)
  if (reason) throw new Error(reason.message)
  const { title } = batch(cwd, nextRelease.version, [])
  // changie consumed the fragments and the lead text; the lead itself, title line included, goes with them
  rmSync(join(cwd, UNRELEASED, LEAD), { force: true })
  // the versioned file is what CHANGELOG.md is merged from and what the second generateNotes reads
  const batched = join(cwd, CHANGES, `${nextRelease.version}.md`)
  writeFileSync(batched, withTitle(readFileSync(batched, 'utf8'), title))
  changie(cwd, ['merge'])
}

/**
 * The bump and version semantic-release would compute for the checked-out commit, from the last `v*` tag, or
 * undefined when no commit bumps it. No workflow run: scripts/release.sh refuses on it before the merge line.
 */
export async function nextRelease(
  cwd: string,
): Promise<{ bump: string; version: string } | undefined> {
  const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const tag = git('describe', '--tags', '--abbrev=0', '--match', 'v*').trim()
  const commits = git('log', '--format=%H%x00%B%x00', `${tag}..HEAD`)
    .split('\0')
    .reduce<{ hash: string; message: string }[]>((all, part, index, parts) => {
      if (index % 2 === 0 && part.trim()) {
        all.push({ hash: part.trim(), message: (parts[index + 1] ?? '').trim() })
      }
      return all
    }, [])
  const bump = await analyzeCommits(
    {},
    {
      cwd,
      commits,
      lastRelease: { gitHead: tag },
      nextRelease: { version: '' },
      logger: { log: () => {} },
    },
  )
  if (bump !== 'major' && bump !== 'minor' && bump !== 'patch') return undefined
  const [major = 0, minor = 0, patch = 0] = tag.slice(1).split('.').map(Number)
  const version = {
    major: `${major + 1}.0.0`,
    minor: `${major}.${minor + 1}.0`,
    patch: `${major}.${minor}.${patch + 1}`,
  }[bump]
  return { bump, version }
}

if (import.meta.main) {
  const [command, version] = process.argv.slice(2)
  const cwd = join(import.meta.dirname, '..')
  if (command === 'next') {
    const next = await nextRelease(cwd)
    if (next) console.log(`${next.bump} ${next.version}`)
    process.exit(0)
  }
  if (command !== 'notes' || !version) {
    console.error('usage: bun scripts/release-plugin.ts next | notes <version>')
    process.exit(2)
  }
  try {
    console.log(renderNotes({ cwd, version, dryRun: false }))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
