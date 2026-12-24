/**
 * What `basaltAstro()` does to the finished site at `astro:build:done`, apart from Astro so a test
 * can run it on a folder: put each page's listeners in its head (only the duties that page renders), and
 * remove the client bundles no page reaches.
 */
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

import { siteScript } from '../static/site-script'
import type { SiteScriptOptions, SiteScriptPart } from '../static/site-script'
import { htmlFiles } from './islands'

/** The markup each duty of `siteScript()` serves: a page that renders none of it needs no listener. */
const MARKERS: readonly (readonly [SiteScriptPart, readonly string[]])[] = [
  ['scheme', ['data-basalt-scheme']],
  ['accent', ['data-basalt-accent']],
  ['copy', ['data-basalt-copy']],
  ['tabs', ['data-basalt-tabs']],
  ['nav', ['data-basalt-nav', 'data-basalt-top']],
  ['picture', ['data-basalt-eager']],
  ['follow', ['data-basalt-follow']],
  ['diagram', ['data-basalt-diagram']],
  ['motion', ['data-basalt-motion']],
  ['index', ['data-basalt-index']],
  ['days', ['data-basalt-days']],
]

// The diagram duty reads its picture once the page is parsed, so a client-only island, which draws
// later, gets nothing from it.
const ALL: readonly SiteScriptPart[] = MARKERS.map(([part]) => part).filter((p) => p !== 'diagram')

/** An island that renders on the client only leaves no markup behind: any part may sit in it. */
const CLIENT_ONLY = /<astro-island\b[^>]*\sclient="only"/

/** The duties of `siteScript()` the page's markup needs; every duty but the diagram's when a client-only island may draw one. */
export function partsOf(html: string): SiteScriptPart[] {
  const has = (names: readonly string[]): boolean => names.some((n) => html.includes(n))
  const any = CLIENT_ONLY.test(html)
  return MARKERS.flatMap(([part, names]) =>
    (any && ALL.includes(part)) || has(names) ? [part] : [],
  )
}

/**
 * Writes `siteScript()` into the head of every page, with the duties that page renders and none for a
 * page with none. Returns the pages that got one.
 */
export function injectPageScripts(outDir: string, scheme: SiteScriptOptions = {}): string[] {
  const injected: string[] = []
  for (const file of htmlFiles(outDir)) {
    const html = readFileSync(file, 'utf8')
    const parts = partsOf(html)
    const end = html.indexOf('</head>')
    if (parts.length === 0 || end === -1) continue
    writeFileSync(
      file,
      `${html.slice(0, end)}<script>${siteScript(scheme, parts)}</script>${html.slice(end)}`,
    )
    injected.push(file)
  }
  return injected
}

const TEXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.xml', '.txt'])

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}

/**
 * The JavaScript files of `_astro` that nothing reaches: no page, stylesheet or manifest names them, and
 * no bundle a page reaches imports them. Astro builds its client runtime whether or not an island
 * uses it, so a site with no island leaves it behind.
 */
export function unusedBundles(outDir: string): string[] {
  const all = files(outDir)
  const bundles = new Map(
    all
      .filter((f) => /[\\/]_astro[\\/]/.test(f) && ['.js', '.mjs'].includes(extname(f)))
      .map((f) => [f, basename(f)] as const),
  )
  const reached = new Set<string>()
  const queue: string[] = all.filter((f) => !bundles.has(f) && TEXT.has(extname(f)))
  const scan = (text: string): void => {
    for (const [path, name] of bundles) {
      if (reached.has(path) || !text.includes(name)) continue
      reached.add(path)
      queue.push(path)
    }
  }
  for (let i = 0; i < queue.length; i++) scan(readFileSync(queue[i] as string, 'utf8'))
  return [...bundles.keys()].filter((f) => !reached.has(f)).toSorted()
}

/** Deletes {@link unusedBundles} (and their source maps); returns what it deleted. */
export function removeUnusedBundles(outDir: string): string[] {
  const unused = unusedBundles(outDir)
  for (const file of unused) {
    rmSync(file)
    rmSync(`${file}.map`, { force: true })
  }
  return unused
}
