/**
 * The files `basaltAstro({ crawl })` writes into a built site: `robots.txt`, `llms.txt` and a Markdown
 * twin per content page; `writeSitemapXml` copies the sitemap index to `sitemap.xml`. Apart from Astro so a
 * test can run it on a folder. Titles, descriptions and addresses come from the built pages' heads, so a
 * file never says other than its page; a twin's body is the content file's own Markdown, its MDX expressions filled from the built page, its JSX tags reduced to their words and what a part draws by itself (a table's rows, an inline mark's word) taken from that page.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { builtTables, decode } from './built-tables'
import { htmlFiles } from './islands'
import { resolveProse } from './prose-values'

export type BasaltCrawlOptions = {
  /** Paths no crawler may fetch, such as `/room`: a `Disallow` line in every group of `robots.txt`, and no line of `llms.txt`. */
  disallow?: readonly string[]
  /** Write `llms.txt`. The heading and summary default to the home page's site name and description. */
  llms?: boolean | { title?: string; summary?: string }
  /**
   * Write a Markdown twin of each content page: the content folder (from the project root) to the path
   * its pages are served under, such as `{ 'src/content/docs': '/', 'src/guides': '/guides/' }`.
   */
  twins?: Readonly<Record<string, string>>
  /**
   * What a repeated title, a repeated or missing description and a description over 160 characters do:
   * `warn` (the default) prints each, `error` fails the build before a crawl file is written.
   */
  headIssues?: 'warn' | 'error'
}

/**
 * The crawlers `robots.txt` names, each in its own group: search, user-triggered and training crawlers of
 * the assistants and search engines. Each token carries its source, all read 2026-11-22; re-read the
 * vendor's page when the list changes. A crawler not named here falls to the `*` group.
 */
export const CRAWLERS = [
  // OpenAI, search, user-triggered and training: developers.openai.com/api/docs/bots
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  // Anthropic, search, user-triggered and training: support.claude.com/en/articles/8896518
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  // Perplexity, search and user-triggered: docs.perplexity.ai/docs/resources/perplexity-crawlers
  'PerplexityBot',
  'Perplexity-User',
  // Google, search and training (Google-Extended): developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers
  'Googlebot',
  'Google-Extended',
  // Apple, search and training: support.apple.com/en-us/119829
  'Applebot',
  'Applebot-Extended',
  // Microsoft Bing, search: www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0
  'bingbot',
] as const

/** `robots.txt`: everything allowed but `disallow`, which each group repeats (a named group inherits nothing from `*`). */
export function robotsTxt({
  disallow = [],
  sitemap,
}: {
  disallow?: readonly string[] | undefined
  sitemap?: string | undefined
}): string {
  const group = (agent: string): string =>
    [`User-agent: ${agent}`, 'Allow: /', ...disallow.map((path) => `Disallow: ${path}`)].join('\n')
  const groups = [...CRAWLERS, '*'].map(group).join('\n\n')
  return sitemap === undefined ? `${groups}\n` : `${groups}\n\nSitemap: ${sitemap}\n`
}

/** A built page as its head describes it. */
type Page = {
  /** The path it is served at, without a trailing slash; `/` for the home page. */
  path: string
  address: string
  title: string
  description: string
  siteName: string | undefined
  /** The built file. */
  source: string
  /** The article's own date, `YYYY-MM-DD`. */
  date: string | undefined
}

/** The attributes of every `<name …>` tag in `html`. */
function tags(html: string, name: string): Record<string, string>[] {
  return [...html.matchAll(new RegExp(`<${name}\\b((?:"[^"]*"|'[^']*'|[^>"'])*)>`, 'gi'))].map(
    (m) =>
      Object.fromEntries(
        [...(m[1] ?? '').matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)].map((a) => [
          a[1] as string,
          decode(a[2] ?? a[3] ?? ''),
        ]),
      ),
  )
}

/** Whether the page is a redirect stub: a meta refresh stands in place of content. */
export function isRedirect(html: string): boolean {
  return tags(html, 'meta').some((m) => m['http-equiv']?.toLowerCase() === 'refresh')
}

/** The path a built file is served at: `guides/a/index.html` and `guides/a.html` are `/guides/a`. */
function pathOf(outDir: string, file: string): string {
  const rel = relative(outDir, file).split(sep).join('/')
  return `/${rel.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '')}`
}

/** The page a file holds, or `null` for one a crawler is not meant to read: `noindex`, a redirect, the 404. */
function readPage(outDir: string, file: string, home: URL): Page | null {
  const path = pathOf(outDir, file)
  const html = readFileSync(file, 'utf8')
  // Astro's redirect stub has no `</head>`: the whole file is then its head.
  const end = html.indexOf('</head>')
  const head = end === -1 ? html : html.slice(0, end + 1)
  const meta = tags(head, 'meta')
  const content = (key: string): string | undefined =>
    meta.find((m) => m['name'] === key || m['property'] === key)?.['content']
  if (path === '/404' || content('robots')?.includes('noindex') === true || isRedirect(head))
    return null
  const siteName = content('og:site_name')
  const full = content('og:title') ?? decode(/<title>([^<]*)<\/title>/i.exec(head)?.[1] ?? path)
  const suffix = ` | ${siteName}`
  const canonical = tags(head, 'link').find((l) => l['rel'] === 'canonical')?.['href']
  return {
    path,
    source: file,
    address: canonical ?? new URL(path.slice(1), home).href,
    title: siteName !== undefined && full.endsWith(suffix) ? full.slice(0, -suffix.length) : full,
    description: content('description') ?? '',
    siteName,
    date: (content('article:modified_time') ?? content('article:published_time'))?.slice(0, 10),
  }
}

/** The longest description `headIssues` passes; a search result cuts a longer one. */
const DESCRIPTION_MAX = 160

/** One line per title or description two pages share, and per missing or over-long description. */
function headFindings(pages: readonly Page[]): string[] {
  const sorted = pages.toSorted((a, b) => a.path.localeCompare(b.path, 'en'))
  const repeated = (key: 'title' | 'description'): string[] => {
    const paths = new Map<string, string[]>()
    for (const page of sorted) paths.set(page[key], [...(paths.get(page[key]) ?? []), page.path])
    return [...paths]
      .filter(([value, same]) => value !== '' && same.length > 1)
      .map(([value, same]) => `repeated ${key} "${value}": ${same.join(', ')}`)
  }
  return [
    ...repeated('title'),
    ...repeated('description'),
    ...sorted.flatMap(({ path, description }) => {
      if (description === '') return [`missing description: ${path}`]
      return description.length > DESCRIPTION_MAX
        ? [`description of ${description.length} characters (over ${DESCRIPTION_MAX}): ${path}`]
        : []
    }),
  ]
}

/** One path segment as Astro's content loaders write an id. */
const slugSegment = (segment: string): string =>
  segment
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-')

/** The words a built page shows, a space between blocks so their words do not join. */
const textOf = (html: string): string =>
  decode(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
      .replace(/<\/?(?:p|li|div|h[1-6]|td|th|tr|figcaption|blockquote|br)\b[^>]*>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )

/** A content file apart from its frontmatter: the keys a twin reads, and the Markdown. */
function entry(text: string, mdx: boolean): { slug?: string; date?: string; body: string } {
  const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  const keys = new Map(
    [...(front?.[1] ?? '').matchAll(/^(\w+):[ \t]*(.+?)[ \t]*$/gm)].map((m) => [
      m[1] as string,
      (m[2] as string).replace(/^(['"])(.*)\1$/, '$2'),
    ]),
  )
  const slug = keys.get('slug')
  const date = ['lastUpdated', 'updated', 'modified', 'date', 'published']
    .map((key) => /^\d{4}-\d{2}-\d{2}/.exec(keys.get(key) ?? '')?.[0])
    .find((value) => value !== undefined)
  let body = text.slice(front?.[0].length ?? 0).trim()
  if (mdx) body = withoutEsm(body)
  return {
    ...(slug !== undefined && { slug }),
    ...(date !== undefined && { date }),
    body: body.replace(/^# .*(\r?\n)*/, '').trim(),
  }
}

/** MDX without its `import` and `export` blocks (each runs to a blank line); fenced code is left alone. */
function withoutEsm(body: string): string {
  const out: string[] = []
  let fence = ''
  let esm = false
  for (const line of body.split('\n')) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (fence === '' && !esm && /^(import|export)\s/.test(line) && (out.at(-1) ?? '').trim() === '')
      esm = true
    if (esm) {
      esm = line.trim() !== ''
      continue
    }
    if (mark !== undefined) {
      if (fence === '') fence = mark
      else if (mark.startsWith(fence)) fence = ''
    }
    out.push(line)
  }
  return out.join('\n').trim()
}

/** The `.md` and `.mdx` files under `dir`, relative to it; a name starting with `_` is no page. */
function contentFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((name) => name.split(sep).join('/'))
    .filter((name) => /\.mdx?$/.test(name) && !/(^|\/)_/.test(name))
    .toSorted()
}

type Twin = { page: Page; file: string; text: string }

/** The twins of the content folders: every file whose page the build wrote. */
function twinsOf(
  root: string,
  dirs: Readonly<Record<string, string>>,
  pages: ReadonlyMap<string, Page>,
  today: string,
): Twin[] {
  return Object.entries(dirs).flatMap(([dir, under]) => {
    const folder = join(root, dir)
    const found = (existsSync(folder) ? contentFiles(folder) : []).flatMap((name) => {
      const { slug, date, body } = entry(
        readFileSync(join(folder, name), 'utf8'),
        name.endsWith('.mdx'),
      )
      const id =
        slug ??
        name
          .replace(/\.mdx?$/, '')
          .split('/')
          .map(slugSegment)
          .join('/')
      const path = `/${[under, id.replace(/(^|\/)index$/, '')]
        .join('/')
        .split('/')
        .filter(Boolean)
        .join('/')}`
      const page = pages.get(path)
      if (page === undefined) return []
      let prose = body
      if (name.endsWith('.mdx')) {
        const html = readFileSync(page.source, 'utf8')
        const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)]
        const built = {
          text: textOf(html),
          // The page's own title heading is the layout's, not one the source body writes.
          headings: headings
            .map((match) => ({ level: Number(match[1]), text: textOf(match[2] ?? '') }))
            .filter(({ level, text }) => level !== 1 || text !== page.title),
          tables: builtTables(html),
        }
        prose = resolveProse(body, built, `${dir}/${name}`)
      }
      const stated = date ?? page.date
      const when = stated === undefined ? `Built: ${today}` : `Date: ${stated}`
      return [
        {
          page,
          file: path === '/' ? 'index.md' : `${path.slice(1)}.md`,
          text: `# ${page.title}\n\nAddress: ${page.address}\n${when}\n\n${prose}\n`,
        },
      ]
    })
    if (found.length === 0)
      throw new Error(
        `basalt-ui: crawl.twins: no Markdown file in "${dir}" has a built page under "${under}"`,
      )
    return found
  })
}

const capitalized = (segment: string): string =>
  segment.charAt(0).toUpperCase() + segment.slice(1).replaceAll('-', ' ')

/**
 * `llms.txt`: a heading, a summary, the pages of no folder, then one section per top-level folder of the
 * site, every page with its title, address and description.
 */
export function llmsTxt(
  title: string,
  summary: string,
  pages: readonly { path: string; address: string; title: string; description: string }[],
): string {
  const folders = new Set(
    pages.flatMap((page) => {
      const [, first, second] = page.path.split('/')
      return second === undefined ? [] : [first as string]
    }),
  )
  const sections = new Map<string, string[]>([['', []]])
  for (const page of pages.toSorted((a, b) => a.path.localeCompare(b.path, 'en'))) {
    const first = page.path.split('/')[1] ?? ''
    const heading = folders.has(first) ? capitalized(first) : ''
    const note = page.description === '' ? '' : `: ${page.description}`
    const lines = sections.get(heading) ?? []
    lines.push(`- [${page.title}](${page.address})${note}`)
    sections.set(heading, lines)
  }
  const body = [...sections]
    .filter(([, lines]) => lines.length > 0)
    .map(([heading, lines]) => `${heading === '' ? '' : `## ${heading}\n\n`}${lines.join('\n')}`)
  return `${[`# ${title}`, ...(summary === '' ? [] : [`> ${summary}`]), ...body].join('\n\n')}\n`
}

export type CrawlBuild = {
  options: BasaltCrawlOptions
  /** The built site. */
  outDir: string
  /** The project root the `twins` folders are relative to. */
  root: string
  /** `site` from `astro.config`. */
  site: string | undefined
  /** `base` from `astro.config`. */
  base?: string | undefined
  /** Whether the build writes `@astrojs/sitemap`'s index, which `robots.txt` then names. */
  sitemap: boolean
  /** The build's day, for a twin whose content states no date. */
  today?: string
}

/**
 * `sitemap.xml`: a copy of the index `@astrojs/sitemap` wrote as `sitemap-index.xml`, at the path crawlers and
 * SEO tools try first. The integration names its own files under `site` and `base`, so the copy lists them
 * all, however many there are. Writes nothing, and returns false, when the build wrote no index.
 */
export function writeSitemapXml(outDir: string): boolean {
  const source = join(outDir, 'sitemap-index.xml')
  if (!existsSync(source)) return false
  const target = join(outDir, 'sitemap.xml')
  if (existsSync(target))
    throw new Error(
      "basalt-ui: sitemap would overwrite sitemap.xml: remove the site's own file (public/ or an endpoint) or drop @astrojs/sitemap",
    )
  writeFileSync(target, readFileSync(source))
  return true
}

/** Writes the crawl files into the built site; returns their paths relative to it. */
export function writeCrawlFiles(build: CrawlBuild): string[] {
  const { options, outDir, site } = build
  if (site === undefined)
    throw new Error('basalt-ui: crawl needs `site` in astro.config: its files name full addresses')
  const home = new URL(`${(build.base ?? '/').replace(/\/*$/, '')}/`, site)
  const disallow = options.disallow ?? []
  const pages = new Map(
    htmlFiles(outDir).flatMap((file) => {
      const page = readPage(outDir, file, home)
      if (page === null) return []
      const { pathname } = new URL(page.path.slice(1), home)
      return disallow.some((path) => pathname.startsWith(path)) ? [] : [[page.path, page] as const]
    }),
  )
  const findings = headFindings([...pages.values()])
  if (options.headIssues === 'error' && findings.length > 0)
    throw new Error(`basalt-ui: crawl.headIssues:\n${findings.join('\n')}`)
  // oxlint-disable-next-line no-console -- the build log is where a warning about a built page belongs
  for (const finding of findings) console.warn(`[basalt-ui] crawl: ${finding}`)
  const today = build.today ?? new Date().toISOString().slice(0, 10)
  const twins = twinsOf(build.root, options.twins ?? {}, pages, today)
  const files = new Map(twins.map((twin) => [twin.file, twin.text]))
  files.set(
    'robots.txt',
    robotsTxt({
      disallow,
      sitemap: build.sitemap ? new URL('sitemap-index.xml', home).href : undefined,
    }),
  )
  if (options.llms !== undefined && options.llms !== false) {
    const words = options.llms === true ? {} : options.llms
    const front = pages.get('/')
    const title = words.title ?? front?.siteName ?? front?.title
    if (title === undefined)
      throw new Error(
        'basalt-ui: crawl.llms needs a `title`: the site has no home page to take it from',
      )
    const twinned = new Map(
      twins.map((twin) => [twin.page.path, new URL(twin.file, home).href] as const),
    )
    files.set(
      'llms.txt',
      llmsTxt(
        title,
        words.summary ?? front?.description ?? '',
        [...pages.values()].map((page) => ({
          ...page,
          address: twinned.get(page.path) ?? page.address,
        })),
      ),
    )
  }
  // A file of `public/` or of an endpoint is the site's own: overwriting it would drop its lines silently.
  const taken = [...files.keys()].filter((file) => existsSync(join(outDir, file)))
  if (taken.length > 0)
    throw new Error(
      `basalt-ui: crawl would overwrite ${taken.join(', ')}: remove the site's own file (public/ or an endpoint) or switch that part of crawl off`,
    )
  for (const [file, text] of files) writeFileSync(join(outDir, file), text)
  return [...files.keys()].toSorted()
}
