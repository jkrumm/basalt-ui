/**
 * `basalt-ui/astro`: the Astro integration of the site profile. One line of `astro.config`
 * (`integrations: [react(), basaltAstro()]`) wires Tailwind 4 (`@tailwindcss/vite`), the
 * `basalt-ui/static.css` sheet on every page, the three basalt faces through the Astro Fonts API and
 * the inline head scripts: the scheme boot on every page, then the static parts' listeners on the pages
 * that render one of those parts (a built site; the dev server and an adapter site inline them on every page). The faces still
 * need `<BasaltFonts />` from `basalt-ui/astro/BasaltFonts.astro` in the layout's head: Astro emits a
 * face only where its font component renders. The parts themselves are `basalt-ui/static`.
 *
 * It also writes `.basalt/sources.css` (the sheet with the `@source` lines of what the site's and its workspace libraries'
 * basalt imports reach: files in a build, folders in the dev server) and, when the build is done, fails it on a part that needs JavaScript rendered
 * outside an island (`ASTRO_PARTS`, `interaction: 'required'`). It also drops the client bundles no built
 * page reaches (Astro writes its client runtime even for a site with no island), and, when asked,
 * draws each page's share image (`share-image.ts`).
 */
import { BASALT_FONTS } from './fonts'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { themeScript } from '../css/theme-script'
import type { ThemeScriptOptions } from '../css/theme-script'
import { siteScript } from '../static/site-script'
import { dedupeBasalt, installedPackage } from '../vite/graph'
import { SOURCES_PATH } from '../vite/sources'
import { withTableSheet } from '../vite/table-sheet'
import type { SiteMdxLabels } from '../static/mdx'
import { injectPageScripts, removeUnusedBundles } from './build'
import { writeCrawlFiles, writeSitemapXml } from './crawl'
import type { BasaltCrawlOptions, CrawlBuild } from './crawl'
import { deadIslandMessage, deadIslands } from './islands'
import { wireNotes } from './notes'
import type { MarkdownConfig } from './notes'
import { renderSiteSources, siteImports, siteTokenRows, tokenSheets } from './sources'
import {
  drawShareImages,
  loadShareImageEngine,
  shareColors,
  shareImageFonts,
  shareImageMark,
} from './share-image'
import type { ShareImageOptions } from './share-image'
import { SPECULATION_HEADER, speculationRules, SPECULATION_RULES_FILE } from './speculation'

export { ASTRO_PARTS } from './parts'
export { basaltSearch } from './search'
export { basaltShiki } from './shiki'
export type { BasaltCrawlOptions } from './crawl'
export type { BasaltSearchOptions } from './search'
export type { BasaltShikiConfig } from './shiki'
export type { SiteHeadAuthor, SiteHeadProps } from './head'
export type { ShareImageNode, ShareImageOptions, ShareImagePage } from './share-image'
export type { AstroPart } from './parts'
export type { IslandMessages } from './mdx/messages'

/** The slice of Astro's `astro:config:setup` hook this integration calls; typed here so basalt needs no `astro` dependency. */
export type AstroSetupHook = (options: {
  command?: string
  config: {
    root: URL
    adapter?: unknown
    markdown?: MarkdownConfig
    site?: string
    base?: string
    integrations?: readonly { name: string }[]
    publicDir?: URL | undefined
    srcDir?: URL | undefined
  }
  updateConfig: (config: Record<string, unknown>) => unknown
  injectScript: (stage: 'head-inline' | 'page-ssr', content: string) => void
  addClientDirective: (directive: { name: string; entrypoint: string }) => void
}) => void | Promise<void>

/** The slice of Astro's `astro:config:done` hook this integration reads: the `trailingSlash` setting. */
export type AstroConfigDoneHook = (options: { config: { trailingSlash?: string } }) => void

/** The slice of Astro's `astro:build:done` hook this integration reads: the output directory. */
export type AstroBuildDoneHook = (options: {
  dir: URL
  logger: { info: (message: string) => void }
}) => void | Promise<void>

type LastIntegration = {
  name: string
  hooks: Record<string, (options: never) => unknown>
}

/**
 * An integration whose `astro:build:done` runs after every other's. Astro runs an integration added from a
 * setup hook after the ones listed, and runs that one's own setup after `@astrojs/starlight` has added its
 * sitemap, so a second hop puts `done` behind that too.
 */
function afterOthers(name: string, done: AstroBuildDoneHook): LastIntegration {
  const last: LastIntegration = { name, hooks: { 'astro:build:done': done } }
  return {
    name: `${name}-hop`,
    hooks: {
      'astro:config:setup': ({
        updateConfig,
      }: Pick<Parameters<AstroSetupHook>[0], 'updateConfig'>) =>
        updateConfig({ integrations: [last] }),
    },
  }
}

const copySitemapIndex: AstroBuildDoneHook = ({ dir }) => {
  writeSitemapXml(fileURLToPath(dir))
}

/** The integration object Astro reads from `integrations`. */
export type BasaltAstroIntegration = {
  name: 'basalt-ui'
  hooks: { 'astro:config:setup': AstroSetupHook; 'astro:build:done': AstroBuildDoneHook }
}

/** The Fontsource subsets the faces load: `latin` and `latin-ext` unless the site names its own. */
export type BasaltFontsOptions = {
  /** Fontsource subset names, such as `['latin', 'cyrillic', 'greek']`. */
  subsets: readonly string[]
}

export type BasaltAstroOptions = {
  /** Scheme options (`basalt-ui/theme-script`): the boot script reads and the theme switch writes the same key, attribute and cookie. */
  scheme?: ThemeScriptOptions
  /**
   * Register basalt's faces with the Astro Fonts API (Fontsource provider). Default `true`; `false`
   * leaves fonts to the site, which then sets `--basalt-font-sans`, `--basalt-font-head` and
   * `--basalt-font-mono` itself, through the `fonts` key of its series file. `{ subsets }` loads the faces for the scripts the site writes in.
   */
  fonts?: boolean | BasaltFontsOptions
  /**
   * Write `.basalt/sources.css` and inject it on every page in place of `basalt-ui/static.css`.
   * Default `true`; `false` for a site that imports `basalt-ui/static.css` and lists its sources itself.
   */
  sources?: boolean
  /**
   * Give plain `.md` content the parts an `.mdx` page gets from `siteMdxComponents`: a copy button on each
   * code block, an anchor on each `h2`-`h4` and a scroller around each table. The words are yours, as for the
   * MDX map. Default off: Markdown renders as Astro writes it, which suits a Starlight docs site. An `.mdx`
   * file is never touched. Works with Astro's `satteri` and `unified` Markdown processors.
   */
  markdown?: SiteMdxLabels
  /**
   * Prefetch same-origin document links: the build writes `speculationrules.json` and logs the `Speculation-Rules`
   * header the host must send with each document. Prefetch only, never prerender. Default `false`: a host opts in.
   * `{ prefetch: { exclude: ['/room*', '/api/*'] } }` also leaves out paths that other apps serve behind the same
   * origin, besides `/demo*` and files.
   */
  speculation?: 'prefetch' | { prefetch: { exclude?: readonly string[] } } | false
  /**
   * Write what crawlers and coding agents read into the built site: `robots.txt` (every known crawler
   * allowed), `llms.txt` and a Markdown twin per content page. Needs `site` in `astro.config`. Default off. The `sitemap.xml` index is not under this option: it follows `@astrojs/sitemap`.
   */
  crawl?: BasaltCrawlOptions
  /**
   * Draw one 1200x630 PNG per page at the end of a static build, from the page's `og:title` and
   * `og:description`, in the site's token colors and heading face, with its mark, and name it in the
   * page's head (`SiteHead`, or the build for a page with another head). Needs `site` in
   * `astro.config` and the optional peers `satori` and `@resvg/resvg-js`. Default `false`.
   */
  shareImages?: boolean | ShareImageOptions
}

/** Writes the site's sources sheet when its bytes change; returns its absolute path. */
function writeSiteSources(root: string, srcDir: string, build: boolean, markdown: boolean): string {
  const outFile = join(root, SOURCES_PATH)
  const { keys, tags, modules } = siteImports(srcDir)
  const css = renderSiteSources({
    outFile,
    pkgRoot: installedPackage(root),
    keys,
    tags,
    tokenSheets: tokenSheets(root),
    // The notes plugin writes its parts into Markdown, so no import of the site's names them.
    ...(build && {
      modules: markdown
        ? [...modules, { specifier: 'basalt-ui/astro/notes', names: '*' }]
        : modules,
    }),
  })
  if (!existsSync(outFile) || readFileSync(outFile, 'utf8') !== css) {
    mkdirSync(dirname(outFile), { recursive: true })
    writeFileSync(outFile, css)
  }
  return outFile
}

type FontProviders = { fontsource: () => unknown }

/**
 * Imports a module as the site resolves it, from the project root: the site's own Astro and its
 * Tailwind plugin, never a copy next to basalt (an isolated install links neither for basalt).
 */
async function fromSite<T>(root: URL, specifier: string): Promise<T> {
  const require = createRequire(new URL('package.json', root))
  return (await import(pathToFileURL(require.resolve(specifier)).href)) as T
}

/**
 * A site module that imports `basalt-ui/table` (a table island of its own) gets the table tiers, as
 * `basalt()` adds them to an app, so a phone card and a scroller need no import by hand. The `DataTable`
 * MDX tag's island imports the sheet itself.
 */
const tableSheetPlugin = {
  name: 'basalt-ui:table-sheet',
  transform(code: string, id: string): { code: string; map: null } | null {
    const next = withTableSheet(code, id)
    return next === null ? null : { code: next, map: null }
  },
}

/**
 * The boot every page carries: the scheme, before paint. A content site stamps the scheme only: it has
 * no appearance setter, so the appearance statement would be bytes on every page for nothing.
 */
function bootScript(options: BasaltAstroOptions = {}): string {
  return themeScript({ ...options.scheme, appearance: false })
}

/**
 * The parts' listeners ride in the head of the pages that render a part (`injectPageScripts`, at the
 * end of a static build). Where no build pass can see the pages (the dev server, a site with an
 * adapter) every page gets them after the boot.
 */
function headScript(options: BasaltAstroOptions, perPage: boolean): string {
  const boot = bootScript(options)
  return perPage ? boot : `${boot};${siteScript(options.scheme)}`
}

/** The `client:interaction` directive's module, beside this file once built (`dist/astro/`). */
const INTERACTION_ENTRYPOINT = fileURLToPath(new URL('./interaction.client.js', import.meta.url))

/**
 * The Astro integration of the `site` profile. Put it after `react()`; do not also add
 * `@tailwindcss/vite` by hand.
 *
 * @useWhen an Astro site renders `basalt-ui/static` parts and wants basalt's CSS, fonts and head scripts
 * @neverWhen the site is a Vite or TanStack Start app (use `basalt()` from `basalt-ui/vite`)
 * @instead basalt
 *
 * @example
 * import react from '@astrojs/react'
 * import { defineConfig } from 'astro/config'
 * import { basaltAstro } from 'basalt-ui/astro'
 *
 * export default defineConfig({ integrations: [react(), basaltAstro()] })
 */
export function basaltAstro(options: BasaltAstroOptions = {}): BasaltAstroIntegration {
  // A static build writes each page's listeners itself; anything else keeps them in every head.
  let perPage = false
  let project: Pick<CrawlBuild, 'root' | 'site' | 'base' | 'sitemap'> | undefined
  const share = options.shareImages === true ? {} : options.shareImages || undefined
  let draw: ((outDir: string) => Promise<string[]>) | undefined
  return {
    name: 'basalt-ui',
    hooks: {
      'astro:config:setup': async ({
        command,
        config,
        updateConfig,
        injectScript,
        addClientDirective,
      }) => {
        perPage = command === 'build' && (config.adapter === undefined || config.adapter === null)
        // Starlight adds the sitemap itself, after this hook.
        project = {
          root: fileURLToPath(config.root),
          site: config.site,
          base: config.base,
          sitemap: (config.integrations ?? []).some((i) =>
            ['@astrojs/sitemap', '@astrojs/starlight'].includes(i.name),
          ),
        }
        // After every integration's build hook, so after @astrojs/sitemap wrote the index it copies.
        updateConfig({ integrations: [afterOthers('basalt-ui:sitemap-xml', copySitemapIndex)] })
        const tailwind = await fromSite<{ default: () => unknown }>(
          config.root,
          '@tailwindcss/vite',
        )
        const plugins = [tailwind.default(), tableSheetPlugin]
        let define: Record<string, string> | undefined
        if (share !== undefined) {
          const { site } = config
          if (site === undefined)
            throw new Error(
              'basalt-ui: shareImages needs `site` in astro.config: og:image is an absolute URL.',
            )
          if (config.adapter !== undefined && config.adapter !== null)
            throw new Error(
              'basalt-ui: shareImages draws at the end of a static build, and this site has an adapter.',
            )
          const base = `/${config.base ?? ''}/`.replace(/\/{2,}/g, '/')
          define = { __BASALT_SHARE_IMAGES__: JSON.stringify(base) }
          if (command === 'build') {
            const root = fileURLToPath(config.root)
            const publicDir = fileURLToPath(config.publicDir ?? new URL('public/', config.root))
            const engine = await loadShareImageEngine((specifier) =>
              fromSite(config.root, specifier),
            )
            const faces = shareImageFonts(root, share.fonts)
            const mark = shareImageMark(root, publicDir, share.mark)
            draw = (outDir) =>
              drawShareImages({
                outDir,
                site,
                base,
                colors: shareColors(
                  siteTokenRows(root).rows.map((row) =>
                    Array.isArray(row.flags) ? row.flags.map(String) : [],
                  ),
                ),
                mark,
                ...faces,
                template: share.template,
                engine,
              })
          }
        }
        const vite = {
          plugins,
          resolve: { dedupe: dedupeBasalt(fileURLToPath(config.root)) },
          ...(define !== undefined && { define }),
        }
        if (options.fonts === false) {
          updateConfig({ vite })
        } else {
          const astro = await fromSite<{ fontProviders: FontProviders }>(
            config.root,
            'astro/config',
          )
          const provider = astro.fontProviders.fontsource()
          const fonts = BASALT_FONTS.map((f) => ({
            ...f,
            weights: [...f.weights],
            fallbacks: [...f.fallbacks],
            provider,
            styles: ['normal'],
            subsets:
              typeof options.fonts === 'object'
                ? [...options.fonts.subsets]
                : ['latin', 'latin-ext'],
          }))
          updateConfig({ vite, fonts })
        }
        if (options.markdown !== undefined) wireNotes(config.markdown, options.markdown)
        const sheet =
          options.sources === false
            ? 'basalt-ui/static.css'
            : writeSiteSources(
                fileURLToPath(config.root),
                fileURLToPath(config.srcDir ?? new URL('src/', config.root)),
                command === 'build',
                options.markdown !== undefined,
              )
                .split('\\')
                .join('/')
        injectScript('page-ssr', `import ${JSON.stringify(sheet)};`)
        injectScript('head-inline', headScript(options, perPage))
        addClientDirective({ name: 'interaction', entrypoint: INTERACTION_ENTRYPOINT })
      },
      'astro:build:done': ({ dir, logger }) => {
        const out = fileURLToPath(dir)
        const dead = deadIslands(out)
        if (dead.length > 0) throw new Error(deadIslandMessage(dead))
        if (options.speculation !== undefined && options.speculation !== false) {
          const exclude =
            options.speculation === 'prefetch' ? [] : (options.speculation.prefetch.exclude ?? [])
          writeFileSync(join(out, SPECULATION_RULES_FILE), speculationRules(exclude))
          logger.info(SPECULATION_HEADER)
        }
        if (options.crawl !== undefined && project !== undefined) {
          const written = writeCrawlFiles({ ...project, options: options.crawl, outDir: out })
          logger.info(`crawl: ${written.length} files (robots.txt, llms.txt, Markdown twins)`)
        }
        if (!perPage) return
        injectPageScripts(out, options.scheme)
        removeUnusedBundles(out)
        return draw?.(out).then((files) => logger.info(`${files.length} share images`))
      },
    },
  }
}
