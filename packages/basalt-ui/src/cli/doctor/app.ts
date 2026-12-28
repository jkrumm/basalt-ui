/**
 * Check 12: app wiring. Textual, no TS program: the router defaults a profile `app` must set, the
 * `notify` and `ToastHost` pair, `<html lang>`, the scheme boot script, selectors from the 2.x
 * era, and a route file behind every nav link. A missing Playwright is not a finding: the design-loop
 * lines beside the results (`designLoopLines`) name it with the install command.
 */
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { SOURCES_PATH } from '../../vite/sources'
import { tokenize } from '../source-text'
import { resolveAppDir } from '../project'
import { readAstroConfig, setsOption } from './astro-config'
import { isCodeRoutedApp } from '../router-wiring'
import { routePatterns, typechecksBeforeTree } from '../route-tree'
import { utilityClashes } from './utility-clash'
import type { Sheet } from './utility-clash'
import {
  filesUnder,
  need,
  owningRoot,
  readJson,
  readText,
  rootFiles,
  rootsOf,
  verdictOf,
} from './types'
import type { Check, Ctx } from './types'
import type { Manifest, Profile } from '../manifest'

const SOURCE = /\.[cm]?[jt]sx?$/
const HTML_HOSTS = /\.(?:html|[jt]sx)$/
const HIDDEN_INPUT = /<input\b[^>]*\btype\s*=\s*\{?\s*['"]hidden['"]/
const ROUTE_DEFAULTS = [
  'defaultErrorComponent',
  'defaultNotFoundComponent',
  'defaultPendingComponent',
]

type Source = { file: string; text: string }

const load = (ctx: Ctx, files: readonly string[]): Source[] =>
  files.map((file) => ({ file, text: readText(ctx.root, file) ?? '' }))

/** Vite and Astro configs as code: a commented-out plugin is not wired. */
const loadConfigs = (ctx: Ctx, files: readonly string[]): Source[] =>
  load(ctx, files)
    .filter((s) => s.text !== '')
    .map(({ file, text }) => ({ file, text: tokenize(text).code }))

const parentOf = (root: string): string =>
  root.includes('/') ? root.slice(0, root.lastIndexOf('/')) : '.'
/** The install root and `mine`, less a directory only `theirs` names. */
const lookIn = (mine: readonly string[], theirs: readonly string[]): Set<string> =>
  new Set(['.', ...mine].filter((dir) => mine.includes(dir) || !theirs.includes(dir)))
/** Where a Vite config is looked for: the install root and beside each declared root. */
const viteDirs = (roots: readonly string[], others: readonly string[] = []): Set<string> =>
  lookIn(roots.map(parentOf), others.map(parentOf))
/** Where an `index.html` and an Astro config are looked for: the install root, each declared root and beside it. */
const rootDirs = (roots: readonly string[], others: readonly string[] = []): Set<string> => {
  const beside = (list: readonly string[]) => list.flatMap((root) => [root, parentOf(root)])
  return lookIn(beside(roots), beside(others))
}
const VITE_EXTENSIONS = ['ts', 'mts', 'cts', 'js', 'mjs', 'cjs']

/** Astro configs at the install root, at each declared root and beside it. */
function astroConfigs(ctx: Ctx, roots: readonly string[]): Source[] {
  const dirs = rootDirs(roots)
  const candidates = [...dirs].flatMap((dir) =>
    VITE_EXTENSIONS.map((ext) =>
      dir === '.' ? `astro.config.${ext}` : `${dir}/astro.config.${ext}`,
    ),
  )
  return loadConfigs(ctx, candidates)
}

const SITE_INTEGRATIONS =
  'integrations: [react(), basaltAstro({ crawl: {} }), sitemap()] with `site` set to the deployed URL'

/** site: `basaltAstro()` from `basalt-ui/astro` sits in the Astro config, after `react()`. */
function siteFindings(ctx: Ctx, roots: readonly string[]): string[] {
  const configs = astroConfigs(ctx, roots)
  if (configs.length === 0)
    return [
      'site: no astro.config.* at the install root or a declared root (basalt-app setup: Astro integration)',
    ]
  const fix = `${SITE_INTEGRATIONS} (basalt-app setup: Astro integration)`
  return configs.flatMap((c) => {
    const at = c.text.search(/\bbasaltAstro\s*\(/)
    if (at === -1 || !/['"]basalt-ui\/astro['"]/.test(c.text)) {
      return [`site: ${c.file} does not add basaltAstro() from basalt-ui/astro; ${fix}`]
    }
    const react = c.text.search(/\breact\s*\(/)
    if (react === -1 || react > at) {
      return [`site: ${c.file} adds basaltAstro() before react() or without it; ${fix}`]
    }
    return [...seoFindings(c), ...trackedSources(ctx, [c])]
  })
}

/**
 * A site's sitemap.xml and robots.txt are basalt's only with the deployed address, `@astrojs/sitemap` and
 * `crawl` (`basaltAstro()` writes both): each one missing is a finding. Comments do not count.
 */
function seoFindings(c: Source): string[] {
  const config = readAstroConfig(c.text)
  if (config === null)
    return [
      `site: ${c.file} lists no integrations array doctor can read: write ${SITE_INTEGRATIONS}`,
    ]
  const named = (specifier: string, exportName: string) => {
    const local = config.imports(specifier, exportName)
    return config.integrations.filter((call) => call.callee === local)
  }
  const out: string[] = []
  if (!config.site) out.push(`site: ${c.file} sets no site: set the deployed URL`)
  const sitemap = [
    ...named('@astrojs/sitemap', 'default'),
    ...named('@astrojs/starlight', 'default'),
  ]
  if (sitemap.length === 0)
    out.push(`site: ${c.file} adds no @astrojs/sitemap: install it, add sitemap()`)
  const basalt = named('basalt-ui/astro', 'basaltAstro')
  if (!basalt.some((call) => setsOption(call.args, 'crawl', config.objectOf)))
    out.push(`site: ${c.file} sets no crawl: add crawl: {} to basaltAstro() for robots.txt`)
  return out
}

const SHEET = 'node_modules/basalt-ui/dist/css/static.css'
const ROOT_PAINT = /:where\(:root\)\s*\{\s*background-color:\s*var\(--basalt-canvas\)/
const BODY_PAINT = /<(?:html|body)\b[^>]*[\s"'`{]bg-background(?=[\s"'`}>])/

/** The sheet a site loads: the nearest installed `basalt-ui` at or above the install root, or none. */
function installedSheet(ctx: Ctx): Sheet | null {
  let dir = resolve(ctx.root)
  for (;;) {
    const text = readText(dir, SHEET)
    if (text !== null) return { path: resolve(dir, SHEET), text }
    const up = dirname(dir)
    if (up === dir) return null
    dir = up
  }
}

/**
 * site: a layout's root is painted by its own class or by the sheet basaltAstro injects. A layout with no
 * `bg-background` on `<html>` or `<body>`, under an installed sheet that paints no root, leaves the browser's
 * canvas behind every page. No installed sheet is no finding: there is nothing to read.
 */
function paintFindings(ctx: Ctx, roots: readonly string[]): string[] {
  const layouts = roots
    .flatMap((root) => filesUnder(ctx.root, root, /\.astro$/))
    .map((file) => ({ file, text: readText(ctx.root, file) ?? '' }))
    .filter((s) => /<html[\s>]/.test(s.text))
  const sheet = installedSheet(ctx)
  if (sheet === null || ROOT_PAINT.test(sheet.text)) return []
  return layouts
    .filter((s) => !BODY_PAINT.test(s.text))
    .map(
      (s) =>
        `site: ${s.file} leaves the root unpainted: ${SHEET} paints no root and <html> or <body> has no bg-background; upgrade basalt-ui or add bg-background text-foreground to <body>`,
    )
}

/**
 * Vite configs at the install root and beside each of `roots`. A directory only a root in `others`
 * (a profile this reading is not about) sits in is theirs, the install root included.
 */
function viteConfigs(ctx: Ctx, roots: readonly string[], others: readonly string[] = []): Source[] {
  const candidates = [...viteDirs(roots, others)].flatMap((dir) =>
    VITE_EXTENSIONS.map((ext) =>
      dir === '.' ? `vite.config.${ext}` : `${dir}/vite.config.${ext}`,
    ),
  )
  return loadConfigs(ctx, candidates)
}

const ROUTER_STEP = '(basalt-app setup: Router entry)'
const ROUTER_PLUGINS = ['tanstackRouter', 'tanstackStart'] as const
const VIEWPORT_TAG =
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />'

/** The Vite plugin list: basalt, tailwind and the React plugin in the order `basalt-app` gives. */
function viteFindings(
  ctx: Ctx,
  manifest: Manifest,
  configs: readonly Source[],
  appConfigs: ReadonlySet<string>,
): string[] {
  if (configs.length === 0) return []
  const findings = configs.flatMap(({ file, text }) => {
    const router = ROUTER_PLUGINS.find((name) => new RegExp(`\\b${name}\\s*\\(`).test(text))
    const out: string[] = []
    const wired =
      /['"]basalt-ui\/vite['"]/.test(text) &&
      /\bbasalt\s*\(/.test(text) &&
      /\btailwindcss\s*\(/.test(text)
    if (!wired) {
      const list = [...(appConfigs.has(file) && router ? [`${router}()`] : []), 'react()']
      out.push(
        `${file}: the plugins must be [${[...list, 'tailwindcss()', 'basalt()'].join(', ')}] with basalt from basalt-ui/vite (basalt-app setup: Vite plugins)`,
      )
    }
    const react = text.search(/\breact\s*\(/)
    const at = router === undefined ? -1 : text.search(new RegExp(`\\b${router}\\s*\\(`))
    if (react !== -1 && at > react) {
      out.push(`${file}: ${router}() must come before react() (basalt-app setup: Vite plugins)`)
    }
    return out
  })
  const dirs = new Set(configs.map((c) => dirname(c.file)))
  const sheets = new Set([
    ...rootFiles(ctx, manifest, /\.css$/),
    ...[...dirs].flatMap((dir) =>
      filesUnder(ctx.root, dir === '.' ? 'src' : `${dir}/src`, /\.css$/),
    ),
  ])
  if (![...sheets].some((f) => /basalt-ui\/tailwind\.css/.test(readText(ctx.root, f) ?? ''))) {
    findings.push(
      "no stylesheet entry imports basalt-ui/tailwind.css; make the entry exactly: @import 'basalt-ui/tailwind.css'; @import '<path to>/tokens.css'; @import '<path to>/.basalt/sources.css'; (basalt-app setup: Stylesheet entry)",
    )
  }
  return findings
}

/** `<html>` hosts: an `index.html` at the root or beside a declared root, and any JSX with an `<html` tag. */
function htmlHosts(
  ctx: Ctx,
  roots: readonly string[],
  sources: readonly Source[],
  others: readonly string[] = [],
): Source[] {
  const indexes = [...rootDirs(roots, others)]
    .map((dir) => (dir === '.' ? 'index.html' : `${dir}/index.html`))
    .filter((f) => readText(ctx.root, f) !== null)
  return [
    ...load(ctx, indexes),
    ...sources.filter((s) => /<html[\s>]/.test(markup(s.text)) && HTML_HOSTS.test(s.file)),
  ]
}

/** The profile of the deepest declared root holding `file`. */
function profileOf(declared: readonly [string, Profile][], file: string): Profile | undefined {
  const owner = owningRoot(
    declared.map(([root]) => root),
    file,
  )
  return declared.find(([root]) => root === owner)?.[1]
}

// An HTML comment is no markup in an index.html, and the JS tokenizer does not know one.
const COMMENT = /<!--[\s\S]*?-->/g
const markup = (text: string): string =>
  tokenize(text.replace(COMMENT, (comment) => comment.replace(/[^\n]/g, ' '))).code
const htmlTag = (text: string): string => /<html\b[^>]*>/s.exec(markup(text))?.[0] ?? ''
const LITERAL_THEME = /\bdata-theme\s*=\s*(?:"[^"{}]+"|'[^'{}]+')/

/** Whether a route pattern serves the path a nav item links to (`$month` in a link is a param too). */
function serves(pattern: readonly string[], target: readonly string[]): boolean {
  const splat = pattern.indexOf('$$')
  if (splat !== -1) return target.length >= splat && pattern.slice(0, splat).every(same(target))
  return pattern.length === target.length && pattern.every(same(target))
}

const same =
  (target: readonly string[]) =>
  (segment: string, i: number): boolean =>
    segment === '$' || segment === target[i] || target[i]?.startsWith('$') === true

/**
 * The `to` of every `linkOptions`/`navTarget` in a file that calls `defineNav`, for which no route
 * file serves the path. Quiet for an app with no `routes/` directory (code-routed).
 */
function navFindings(sources: readonly Source[]): string[] {
  const files = sources.map((s) => s.file)
  if (!files.some((f) => f.split('/').includes('routes'))) return []
  const patterns = routePatterns(files)
  const found = sources
    .filter((s) => /\bdefineNav\s*\(/.test(s.text))
    .flatMap((s) =>
      [...s.text.matchAll(/\bto:\s*(['"])(\/[^'"]*)\1/g)].map((m) => ({
        file: s.file,
        to: m[2] ?? '/',
      })),
    )
  return found.flatMap(({ file, to }) => {
    const target = to.split(/[?#]/)[0]?.split('/').filter(Boolean) ?? []
    return patterns.some((p) => serves(p, target))
      ? []
      : [`app: ${file} links to ${to} but no route file under routes/ serves it`]
  })
}

/** `build` and `typecheck` scripts of the install root and the app that run `tsc` before the route tree exists. */
function treeFirstFindings(ctx: Ctx): string[] {
  const app = resolveAppDir(ctx.root)
  const files = new Set([
    'package.json',
    ...('error' in app ? [] : [app.rel === '' ? 'package.json' : `${app.rel}/package.json`]),
  ])
  return [...files].flatMap((file) => {
    const scripts = (readJson(ctx.root, file)?.['scripts'] ?? {}) as Record<string, unknown>
    return ['build', 'typecheck'].flatMap((name) => {
      const script = scripts[name]
      if (typeof script !== 'string' || !typechecksBeforeTree(script)) return []
      return [
        `app: ${file} script "${name}" is \`${script}\`: tsc reads src/routeTree.gen.ts before the router plugin writes it, ` +
          'so it fails on a new route; run `vite build` first (`vite build && tsc -b`) or `tsr generate` before tsc (basalt-app setup: Build order)',
      ]
    })
  })
}

/** `<vite dir>/.basalt/sources.css` for each Vite config that calls `basalt()`, when git tracks it. */
function trackedSources(ctx: Ctx, configs: readonly Source[]): string[] {
  const files = configs
    .filter((c) => /\bbasalt(?:Astro)?\s*\(/.test(c.text))
    .map((c) => {
      const dir = dirname(c.file)
      return dir === '.' ? SOURCES_PATH : `${dir}/${SOURCES_PATH}`
    })
  return [...new Set(files)].flatMap((file) => {
    const run = spawnSync('git', ['ls-files', '--error-unmatch', '--', file], {
      cwd: ctx.root,
      stdio: 'ignore',
    })
    return run.status === 0
      ? [
          `${file} is tracked by git: it is regenerated on every run, so ignore it and \`git rm --cached ${file}\``,
        ]
      : []
  })
}

/** The basalt controls that take `name` and submit their value in a native form themselves. */
const NAMED_CONTROLS =
  /from\s*['"]basalt-ui\/ui\/(?:checkbox|checkbox-matrix|radio-group|select|slider|swatch-picker|switch)['"]/

/** A hidden input written beside a basalt control: the control takes `name` itself. A warning. */
function hiddenFieldWarnings(sources: readonly Source[]): string[] {
  return sources
    .filter((s) => NAMED_CONTROLS.test(s.text) && HIDDEN_INPUT.test(tokenize(s.text).code))
    .map(
      (s) =>
        `${s.file}: an <input type="hidden"> beside a basalt control; give the control \`name\` and it submits its value itself`,
    )
}

const check12 = (name: string): Check => ({
  id: 12,
  name,
  run: async (ctx) => {
    const manifest = need(ctx)
    // Each root is held to its own profile: a `tokens` root beside an app owes no app wiring.
    const declared = rootsOf(manifest)
    const roots = declared.map(([r]) => r)
    const allSources = load(ctx, rootFiles(ctx, manifest, SOURCE))
    const findings: string[] = []
    const split = (...profiles: Profile[]): [string[], string[]] => [
      declared.filter(([, p]) => profiles.includes(p)).map(([r]) => r),
      declared.filter(([, p]) => !profiles.includes(p)).map(([r]) => r),
    ]
    const [appRoots, notApp] = split('app')
    const [viteRoots, notVite] = split('bridge', 'parts', 'app')
    const [siteRoots] = split('site')
    const appSources = allSources.filter((s) => profileOf(declared, s.file) === 'app')

    if (appRoots.length > 0) {
      const sources = appSources
      const router = sources.filter((s) => /\bcreateRouter\s*\(/.test(s.text))
      if (router.length === 0)
        findings.push(`app: no createRouter call under the declared roots ${ROUTER_STEP}`)
      const routerText = router.map((s) => s.text).join('\n')
      for (const key of ROUTE_DEFAULTS) {
        if (router.length > 0 && !new RegExp(`\\b${key}\\b`).test(routerText)) {
          findings.push(`app: createRouter does not set ${key} ${ROUTER_STEP}`)
        }
      }
      if (
        !sources.some((s) =>
          /declare\s+module\s+['"]@tanstack\/react-router['"][\s\S]*?\binterface\s+Register\b/.test(
            s.text,
          ),
        )
      ) {
        findings.push(`app: the router \`Register\` interface is not declared ${ROUTER_STEP}`)
      }
      const configs = viteConfigs(ctx, appRoots, notApp)
      const app = resolveAppDir(ctx.root)
      // A code-routed app registers no route plugin, so there is no option to set.
      const coded = !('error' in app) && isCodeRoutedApp(ctx.root, app.rel)
      if (!coded && !configs.some((c) => /autoCodeSplitting\s*:\s*true/.test(c.text))) {
        findings.push(
          `app: no vite config with autoCodeSplitting enabled; searched for vite.config.* in ${[...viteDirs(appRoots, notApp)].join(', ')} (basalt-app setup: Vite plugins)`,
        )
      }
      findings.push(...navFindings(sources))
      findings.push(...trackedSources(ctx, configs))
      if (configs.some((c) => /\btanstackRouter\s*\(/.test(c.text))) {
        findings.push(...treeFirstFindings(ctx))
      }
    }

    if (viteRoots.length > 0) {
      const scoped = {
        ...manifest,
        roots: Object.fromEntries(declared.filter(([r]) => viteRoots.includes(r))),
      }
      const appConfigs = new Set(
        appRoots.length > 0 ? viteConfigs(ctx, appRoots, notApp).map((c) => c.file) : [],
      )
      findings.push(...viteFindings(ctx, scoped, viteConfigs(ctx, viteRoots, notVite), appConfigs))
    }
    const warnings = hiddenFieldWarnings(allSources.filter((s) => HTML_HOSTS.test(s.file)))
    if (siteRoots.length > 0) {
      warnings.push(...(await utilityClashes(ctx, siteRoots, installedSheet(ctx))))
      findings.push(...siteFindings(ctx, siteRoots))
      findings.push(...paintFindings(ctx, siteRoots))
    }

    const sources = allSources
    // A parts library leaves the host to the consuming app: only an app root owes a rendered ToastHost.
    const notifies = appSources.some((s) =>
      /import[^;]*\bnotify\b[^;]*from\s*['"]basalt-ui/s.test(s.text),
    )
    if (notifies && !appSources.some((s) => /<ToastHost\b/.test(tokenize(s.text).code))) {
      findings.push('notify is imported but no ToastHost is rendered')
    }

    const hosts = htmlHosts(ctx, roots, sources)
    const appHosts = new Set(
      appRoots.length > 0 ? htmlHosts(ctx, appRoots, appSources, notApp).map((h) => h.file) : [],
    )
    if (appHosts.size === 0 && appRoots.length > 0)
      findings.push(
        `app: no <html> element found; searched for index.html in ${[...rootDirs(appRoots, notApp)].join(', ')} and the root route`,
      )
    // The vite plugin injects the scheme script unless it is switched off: `basalt()` from
    // `basalt-ui/vite` (`themeScript: false` omits it) or the 2.x `basaltAppPlugin`.
    const bootInjected = viteConfigs(ctx, roots).some(
      (c) =>
        (/\bbasalt\s*\(/.test(c.text) &&
          /basalt-ui\/vite/.test(c.text) &&
          !/themeScript\s*:\s*false/.test(c.text)) ||
        (/\bbasaltAppPlugin\b/.test(c.text) && !/bootScript\s*:\s*false/.test(c.text)),
    )
    for (const host of hosts) {
      const tag = htmlTag(host.text)
      if (!/\blang\s*=/.test(tag)) findings.push(`${host.file}: <html> has no lang`)
      const hardCoded = LITERAL_THEME.test(tag)
      const booted =
        /<script\b[^>]*>[^<]*(?:data-theme|basalt:scheme)/s.test(host.text.replace(COMMENT, '')) ||
        // A Start root route has no index.html for the plugin to inject into: it runs the shipped script itself.
        /<ScriptOnce\b[^>]*>\s*\{\s*themeScript\s*\(/.test(markup(host.text)) ||
        bootInjected
      if (appHosts.has(host.file) && host.file.endsWith('index.html')) {
        const meta = /<meta\s[^>]*name=["']viewport["'][^>]*>/i.exec(markup(host.text))?.[0] ?? ''
        if (!/viewport-fit\s*=\s*cover/.test(meta)) {
          findings.push(
            `${host.file}: the viewport meta must be ${VIEWPORT_TAG} (basalt-app setup: Viewport)`,
          )
        }
      }
      if (!hardCoded && !booted) {
        findings.push(
          `${host.file}: no boot script sets data-theme before paint (or hard-code data-theme on <html>)`,
        )
      }
    }

    for (const file of rootFiles(ctx, manifest, /\.(?:[cm]?[jt]sx?|css|html)$/)) {
      if (/\[data-mantine-color-scheme/.test(readText(ctx.root, file) ?? '')) {
        findings.push(
          `${file}: legacy [data-mantine-color-scheme] selector; key on [data-theme] (basalt-app setup: Scheme selectors)`,
        )
      }
    }

    return { ...verdictOf(findings, 'app wiring is complete'), warnings }
  },
})

export const appChecks: Check[] = [check12('app-wiring')]
