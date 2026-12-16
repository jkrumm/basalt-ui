/**
 * `basaltSearch()`: the static search index of a built Astro site. At `astro:build:done` Pagefind reads
 * the built pages of the docs, guides and articles and writes its index to `<outDir>/pagefind`; the
 * browser loads those files and no server takes part.
 */
import { globSync, readFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isRedirect } from './crawl'
import type { AstroBuildDoneHook, AstroConfigDoneHook } from './index'

export type BasaltSearchOptions = {
  /** The language Pagefind splits and stems words by, for every page. Default `'en'`. */
  lang?: string
  /**
   * The pages to index: a type name (a value of the `type` filter) and the glob of its built HTML files,
   * from the output directory. Replaces the default map: `docs` (`docs/**\/*.html`), `guide`
   * (`guides/**\/*.html`) and `article` (`articles/**\/*.html`). The `index.html` of the folder a glob
   * starts in is the section's own index page and is not indexed.
   */
  sections?: Readonly<Record<string, string>>
}

/** The integration object Astro reads from `integrations`. */
export type BasaltSearchIntegration = {
  name: 'basalt-search'
  hooks: { 'astro:config:done': AstroConfigDoneHook; 'astro:build:done': AstroBuildDoneHook }
}

/** `trailingSlash` of `astro.config`: whether the site serves a page with a slash after its path. */
type Slash = 'always' | 'never' | 'ignore'

const SECTIONS: Readonly<Record<string, string>> = {
  docs: 'docs/**/*.html',
  guide: 'guides/**/*.html',
  article: 'articles/**/*.html',
}

/** Pagefind's ready-made interfaces, which it always writes. A basalt site reads the JS API only. */
const UNUSED = [
  'pagefind-ui.js',
  'pagefind-ui.css',
  'pagefind-modular-ui.js',
  'pagefind-modular-ui.css',
  'pagefind-component-ui.js',
  'pagefind-component-ui.css',
  'pagefind-highlight.js',
]

/** Comments and the text of scripts and styles: a `<main>` written in one is not a tag. */
const INERT = /<!--[\s\S]*?-->|(?<=<(script|style)\b[^>]*>)[\s\S]*?(?=<\/\1\s*>)/gi
/** A start tag, its quoted values read whole, so a `>` or a tag inside an attribute ends nothing. */
const TAG = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const QUOTED = /"[^"]*"|'[^']*'/g

/**
 * The page as Pagefind reads it: the `type` filter before `</head>` and, unless an element already
 * carries it, `data-pagefind-body` on the first `<main>`. `null` for a redirect, which is no page.
 */
function indexable(html: string, file: string, type: string): string | null {
  const tags = html.replace(INERT, (text) => ' '.repeat(text.length))
  if (isRedirect(tags)) return null
  let main: number | undefined
  let marked = false
  for (const { 1: name = '', 2: attrs = '', index } of tags.matchAll(TAG)) {
    if (name.toLowerCase() === 'main') main ??= index + '<main'.length
    marked ||= /\sdata-pagefind-body(?=[\s=/]|$)/.test(attrs.replace(QUOTED, '""'))
  }
  if (!marked && main === undefined)
    throw new Error(
      `basalt-ui: basaltSearch found no <main> on ${file}. Put the page's content in <main>, or mark it data-pagefind-body.`,
    )
  const head = Math.max(0, tags.search(/<\/head\s*>/i))
  const value = type.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  const filter = `<meta data-pagefind-filter="type[content]" content="${value}">`
  const body = marked ? html.length : (main as number)
  return [
    html.slice(0, head),
    filter,
    html.slice(head, body),
    marked ? '' : ' data-pagefind-body',
    html.slice(body),
  ].join('')
}

/** The `index.html` of the folder a glob starts in; none for a glob that names one file. */
function ownIndex(glob: string): string | undefined {
  const segments = glob.split('/')
  const wild = segments.findIndex((segment) => /[*?[{]/.test(segment))
  return wild === -1 ? undefined : [...segments.slice(0, wild), 'index.html'].join('/')
}

/**
 * The URL the site serves a built file at, so a result links where the reader lands: `docs/a.html` (a
 * `file` build) is `/docs/a` and `docs/a/index.html` (a `directory` one) is `/docs/a/`. `trailingSlash`
 * `always` or `never` overrides that; `ignore` keeps the slash only for a file that is an `index.html`.
 */
function pageUrl(file: string, slash: Slash): string {
  const folder = /(^|\/)index\.html$/.test(file)
  const path = file.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '')
  const trailing = slash === 'always' || (slash === 'ignore' && folder)
  const bare = path === '' ? '' : `/${path}`
  return trailing ? `${bare}/` : bare === '' ? '/' : bare
}

/** Every page of every section under `outDir`, with the content Pagefind indexes. */
function sectionPages(
  outDir: string,
  sections: Readonly<Record<string, string>>,
  slash: Slash,
): { sourcePath: string; url: string; content: string }[] {
  return Object.entries(sections).flatMap(([type, glob]) => {
    const skip = ownIndex(glob)
    return globSync(glob, { cwd: outDir })
      .map((file) => file.split(sep).join('/'))
      .filter((file) => file !== skip)
      .toSorted()
      .flatMap((file) => {
        const content = indexable(readFileSync(join(outDir, file), 'utf8'), file, type)
        return content === null ? [] : [{ sourcePath: file, url: pageUrl(file, slash), content }]
      })
  })
}

async function loadPagefind(): Promise<typeof import('pagefind')> {
  try {
    return await import('pagefind')
  } catch (cause) {
    throw new Error(
      'basalt-ui: basaltSearch needs pagefind. Install it with `bun add -d pagefind`.',
      {
        cause,
      },
    )
  }
}

function failOn(errors: readonly string[]): void {
  if (errors.length > 0) throw new Error(`basalt-ui: pagefind: ${errors.join('; ')}`)
}

/**
 * The search index of a built Astro site: Pagefind over the `<main>` of each docs, guides and articles
 * page, with a `type` filter (`docs`, `guide`, `article`), written to `<outDir>/pagefind` for the
 * Pagefind JS API. A result links where the site serves the page: no `.html` on a `build.format: 'file'`
 * site, and the slash `trailingSlash` asks for. Needs the optional peer `pagefind`. The built pages
 * stay as they are.
 *
 * @useWhen an Astro site searches its own docs, guides and articles with no search server
 * @neverWhen the site runs Starlight, which writes its own index to the same folder
 * @instead basaltAstro
 *
 * @example
 * import { basaltAstro, basaltSearch } from 'basalt-ui/astro'
 * export default defineConfig({ integrations: [react(), basaltAstro(), basaltSearch()] })
 */
export function basaltSearch(options: BasaltSearchOptions = {}): BasaltSearchIntegration {
  let slash: Slash = 'ignore'
  return {
    name: 'basalt-search',
    hooks: {
      'astro:config:done': ({ config }) => {
        const { trailingSlash } = config
        slash = trailingSlash === 'always' || trailingSlash === 'never' ? trailingSlash : 'ignore'
      },
      'astro:build:done': async ({ dir, logger }) => {
        const out = fileURLToPath(dir)
        const pages = sectionPages(out, options.sections ?? SECTIONS, slash)
        const output = join(out, 'pagefind')
        const pagefind = await loadPagefind()
        try {
          const { index, errors } = await pagefind.createIndex({
            forceLanguage: options.lang ?? 'en',
          })
          failOn(errors)
          if (index === undefined) throw new Error('basalt-ui: pagefind gave no index')
          const added = await Promise.all(pages.map((page) => index.addHTMLFile(page)))
          failOn(added.flatMap((result) => result.errors))
          failOn((await index.writeFiles({ outputPath: output })).errors)
        } finally {
          await pagefind.close()
        }
        await Promise.all(UNUSED.map((file) => rm(join(output, file), { force: true })))
        logger.info(`search: ${pages.length} pages indexed`)
      },
    },
  }
}
