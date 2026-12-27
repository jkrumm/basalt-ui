/**
 * Which public page draws each part (docs/release.md § Parts no page shows). The pages are the playground's routes,
 * served under basalt-ui.com/demo/, without its test fixtures, and the marketing pages without the lab and the 404.
 * A part's page is derived from imports: the first page that reaches an app file or a shipped block importing it from
 * basalt-ui; the demo's root layout counts for every demo page.
 *
 *   bun scripts/shown.ts --part DataTable     DataTable: /demo/...   (or: no page)
 *   bun scripts/shown.ts                      the parts shipped between 30 and 7 days ago, one line each
 *   bun scripts/shown.ts --file [--dry-run]   the same, and one factory signal for those no page shows
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

import { importedNames } from '../packages/basalt-ui/scripts/part-users'
import { answered, cli } from './bump-issues'
import { createImportGraph } from './import-graph'

const CONSUMERS = 'packages/basalt-ui/scripts/consumers.json'
const DEMO_ROUTES = 'apps/playground/src/routes'
const SITE_PAGES = 'apps/marketing/src/pages'
/** The playground's test fixtures (apps/playground/src/AGENTS.md) and its bare root: no page a reader is shown. */
const DEMO_FIXTURE =
  /^(?:cycle\/|(?:__root|cards|overview|settings|peek\.\$id|scenarios\.\$name)\.tsx$)/
/** The router skips a file or folder that starts with `-`: a helper, never a page. */
const HELPER = /(?:^|\/)-|\.test\.tsx$/
const SITE_HIDDEN = /^(?:lab\/|404\.astro$)/
const DAY = 86_400_000
const DRAWN_AFTER = 7 * DAY
const READ_UNTIL = 30 * DAY

export interface Page {
  url: string
  file: string
}

const scan = (root: string, dir: string, pattern: string): string[] =>
  [...new Bun.Glob(pattern).scanSync(join(root, dir))].toSorted()

const demoUrl = (path: string): string => {
  const segments = path.replace(/\.tsx$/, '').split(/[./]/)
  if (segments.at(-1) === 'index') segments.pop()
  return `/demo/${segments.join('/')}`
}

const siteUrl = (path: string): string =>
  `/${path.replace(/\.astro$/, '').replace(/(^|\/)index$/, '')}`

/** Demo pages before site pages, each sorted by path. */
export function publicPages(root: string): Page[] {
  return [
    ...scan(root, DEMO_ROUTES, '**/*.tsx')
      .filter((path) => !DEMO_FIXTURE.test(path) && !HELPER.test(path))
      .map((path) => ({ url: demoUrl(path), file: `${DEMO_ROUTES}/${path}` })),
    ...scan(root, SITE_PAGES, '**/*.astro')
      .filter((path) => !SITE_HIDDEN.test(path))
      .map((path) => ({ url: siteUrl(path), file: `${SITE_PAGES}/${path}` })),
  ]
}

/** The demo's root layout, drawn around every demo page, which no page imports. */
const DEMO_ROOT = `${DEMO_ROUTES}/__root.tsx`
/** A shipped block is source an app renders: what it imports, the page that reaches it draws. */
const BLOCKS = 'packages/basalt-ui/blocks/'

/** Part name to the URL of the first public page that reaches an import of it. */
export function shownParts(root: string): Map<string, string> {
  const graph = createImportGraph(root)
  const names = new Map<string, string[]>()
  const namesOf = (file: string): string[] => {
    let known = names.get(file)
    if (known === undefined) {
      known = /\.(?:[cm]?[jt]sx?|astro|mdx)$/.test(file)
        ? [...importedNames(file, readFileSync(join(root, file), 'utf8'))]
        : []
      names.set(file, known)
    }
    return known
  }
  const shown = new Map<string, string>()
  const layout = existsSync(join(root, DEMO_ROOT)) ? [DEMO_ROOT] : []
  for (const { url, file } of publicPages(root)) {
    for (const reached of graph.reach(file.startsWith(DEMO_ROUTES) ? [file, ...layout] : [file])) {
      if (!reached.startsWith('apps/') && !reached.startsWith(BLOCKS)) continue
      for (const name of namesOf(reached)) if (!shown.has(name)) shown.set(name, url)
    }
  }
  return shown
}

function git(root: string, args: string[]): string {
  const out = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (out.status !== 0) throw new Error(`git ${args.join(' ')}: ${out.stderr}`)
  return out.stdout
}

/** A part is a PascalCase key: not a hook, a function or a SCREAMING_CASE constant. */
const isPart = (name: string): boolean => /^[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*$/.test(name)

const partsOf = (consumers: string): string[] =>
  Object.keys(JSON.parse(consumers) as Record<string, string>).filter(isPart)

/**
 * The parts the newest release older than 7 days has and the newest one older than 30 days lacks, minus those removed
 * since: a week to draw the page, then about three weeks of releases that read it.
 */
export function dueParts(root: string, now = Date.now()): string[] {
  const tags = git(root, [
    'for-each-ref',
    '--sort=-creatordate',
    '--format=%(refname:short) %(creatordate:unix)',
    'refs/tags/v*',
  ])
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [name = '', seconds] = line.split(' ')
      return { name, at: Number(seconds) * 1000 }
    })
  const partsAt = (age: number): string[] => {
    const tag = tags.find(({ at }) => now - at > age)
    return tag === undefined ? [] : partsOf(git(root, ['show', `${tag.name}:${CONSUMERS}`]))
  }
  const old = new Set(partsAt(READ_UNTIL))
  const current = new Set(partsOf(readFileSync(join(root, CONSUMERS), 'utf8')))
  return partsAt(DRAWN_AFTER)
    .filter((name) => !old.has(name) && current.has(name))
    .toSorted()
}

export interface Signal {
  title: string
  text: string
}

/** Intake takes a title of at most 512 characters; the text lists every part. */
const TITLE_MAX = 512

function titleFor(parts: readonly string[]): string {
  for (let named = parts.length; ; named--) {
    const rest = parts.length - named
    const title = `Show on a public page: ${parts.slice(0, named).join(', ')}${rest > 0 ? ` and ${rest} more` : ''}`
    if (title.length <= TITLE_MAX || named === 1) return title
  }
}

export function signalFor(parts: readonly string[]): Signal {
  return {
    title: titleFor(parts),
    text: [
      'why: these parts shipped more than a week ago and no public page of basalt-ui.com draws them.',
      `what: ${parts.join(', ')}; pages under ${DEMO_ROUTES} (/demo/) and ${SITE_PAGES}.`,
      'change: draw each part on the public page it fits (apps/playground/src/AGENTS.md places a new one).',
      'acceptance: `bun scripts/shown.ts --part <Name>` prints a page, not `no page`, for each part named under what.',
    ].join('\n'),
  }
}

/** Files through the factory; throws unless intake answers `filed` or `amended`. */
function fileSignal({ title, text }: Signal): void {
  console.error(answered(cli.signal('basalt-ui', title, text)))
}

export interface Options {
  root: string
  part?: string
  file?: boolean
  dryRun?: boolean
  now?: number
  print?: (line: string) => void
  send?: (signal: Signal) => void
}

export function run({
  root,
  part,
  file = false,
  dryRun = false,
  now,
  print = console.log,
  send = fileSignal,
}: Options): void {
  const parts = part === undefined ? dueParts(root, now) : [part]
  if (parts.length === 0) return
  const shown = shownParts(root)
  for (const name of parts) print(`${name}: ${shown.get(name) ?? 'no page'}`)
  const hidden = parts.filter((name) => !shown.has(name))
  if (!file || hidden.length === 0) return
  const signal = signalFor(hidden)
  if (dryRun) print(`dry run, not filed: ${signal.title}\n${signal.text}`)
  else send(signal)
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      part: { type: 'string' },
      file: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
    },
  })
  run({
    root: join(import.meta.dirname, '..'),
    part: values.part,
    file: values.file,
    dryRun: values['dry-run'],
  })
}
