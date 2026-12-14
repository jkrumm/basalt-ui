#!/usr/bin/env bun
/**
 * The release-note sentence gate (docs/release.md): every pending changie fragment is published verbatim to npm and
 * GitHub, so its body is one plain line for an app's developer. Only what a script can decide is checked here; whether
 * the sentence names a change an app can notice stays with its author and the release-notes skill.
 *
 * Usage: bun scripts/check-fragment-text.ts [fragments dir]   (default packages/basalt-ui/.changes/unreleased)
 * A finding prints `file: rule`; all are printed before exit 1.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const MAX_LENGTH = 300

const COMMIT_PREFIX = /^(?:feat|fix|chore|docs|refactor|test|perf|ci|revert)(?:\(|!?:)/i
// The one path a sentence has to name: the row of a rename or removal, made absolute in the GitHub release.
const MIGRATING_LINK = /\[MIGRATING\.md\]\(MIGRATING\.md#[^)\s]*\)/g
const CODE_SPAN = /`[^`]*`/g
const REPO_DIR =
  /(?<![\w/.@-])(?:\.{1,2}\/)*(?:src|scripts|apps|packages|docs|tests|node_modules)\//
// Outside backticks only: `package.json` or `main.tsx` is a file of the reader's app.
const SOURCE_FILE = /[\w\]*-]\.(?:tsx?|mjs|json)(?![\w-])/
const ISSUE = /#\d{3,}\b|\bissues?\s+#?\d+/i
// A digit and a letter, so neither a word (`defaced`) nor a byte count reads as a hash.
const HASH = /\b(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,40}\b/

/** The rules one fragment breaks; empty when its sentence may be published. */
export function findings(kind: string, body: string): string[] {
  if (body.trim() === '') return ['the body is empty']
  const prose = body.replace(MIGRATING_LINK, ' ')
  const broken: [boolean, string][] = [
    [/[\r\n]/.test(body), 'the body has a line break: write one line'],
    [body.length > MAX_LENGTH, `the body is ${body.length} characters, over ${MAX_LENGTH}`],
    [COMMIT_PREFIX.test(body.trimStart()), 'the body starts with a commit prefix'],
    [
      REPO_DIR.test(prose) || SOURCE_FILE.test(prose.replace(CODE_SPAN, ' ')),
      'the body names a repo path: name the export, component or command',
    ],
    [ISSUE.test(prose), 'the body names an Issue: use --custom Issues="<ids>"'],
    [HASH.test(prose), 'the body holds a commit hash'],
    [
      kind === 'Breaking' && !body.includes('basalt-ui migrate --from'),
      'a Breaking body carries its `basalt-ui migrate --from <version> --profile <profile>` line',
    ],
  ]
  return broken.filter(([is]) => is).map(([, rule]) => rule)
}

if (import.meta.main) {
  const dir = resolve(process.argv[2] ?? join(ROOT, 'packages/basalt-ui/.changes/unreleased'))
  // lead.md, a major's lead, is prose of its own and not a fragment.
  const files = readdirSync(dir).filter((name) => name.endsWith('.yaml'))
  const lines = files.toSorted().flatMap((name) => {
    const path = join(dir, name)
    const fragment = Bun.YAML.parse(readFileSync(path, 'utf8')) as {
      kind?: unknown
      body?: unknown
    }
    const body = typeof fragment?.body === 'string' ? fragment.body : ''
    return findings(String(fragment?.kind ?? ''), body).map(
      (rule) => `${relative(ROOT, path)}: ${rule}`,
    )
  })
  if (lines.length > 0) {
    console.error('check-fragment-text: a release note is published as written (docs/release.md):')
    for (const line of lines) console.error(`  ${line}`)
    process.exit(1)
  }
}
