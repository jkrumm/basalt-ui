/**
 * `basalt-ui/vite`: `basalt()`, the v3 Vite plugin (docs/v3/ARCHITECTURE.md 4.3). It runs where CI
 * does not, in deploy builds:
 *
 * - It adds `basalt-ui` to `resolve.dedupe`, so the app and its workspace packages bundle one copy.
 * - At build start it fails naming the exact command on a missing peer of an imported subpath
 *   (the package manager's `add …`) and on an ejected file whose recorded seed digest differs from the installed
 *   seed (`basalt-ui sync`).
 * - With ejects in this app it aliases `basalt-ui/ui/<name>` to the local file, bundles basalt-ui
 *   for SSR (`ssr.noExternal`) and keeps the composite subpaths out of the dep optimizer; with none
 *   it sets none of these.
 * - A module of the app that imports `basalt-ui/table` gets `import 'basalt-ui/table.css'` appended,
 *   so the table tiers (cards below the phone width) need no second import from the app.
 * - A module that imports the prose part from `basalt-ui/page`, or the chat part renderer from
 *   `basalt-ui/ai`, gets `import 'basalt-ui/prose.css'` appended, so the stock stylesheet styles it
 *   with no second import.
 * - An installed package that declares basalt-ui as a peer is read for its basalt-ui imports: they
 *   enter sources.css, and an app module importing it gets the sheets they need.
 * - It regenerates `<root>/.basalt/sources.css` each run: the files the app reaches in a build, their
 *   directories in dev.
 * - It owns the head: the theme script, the theme-color pair and, with an app config, the manifest.
 * - With the codeLanguages option it leaves every other code block grammar out (code-languages.ts).
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Plugin, PluginOption, UserConfig } from 'vite'

import { peerAddLine } from '../cli/peers'
import { ALLOTMENT } from './allotment'
import { appModules } from './app-modules'
import { asyncModules } from './async-modules'
import { chunkLayers } from './chunk-layers'
import { codeLanguagesPlugin } from './code-languages'
import { appEjects, staleEjects } from './ejects'
import type { AppEjects } from './ejects'
import { entryModules } from './entry-modules'
import {
  appImports,
  closureOf,
  dedupeBasalt,
  hasPackage,
  installedPackage,
  packageGraph,
  requiredPeers,
} from './graph'
import type { InstalledConsumer } from './graph'
import { headPlugin, serviceWorkerPlugins } from './head'
import type { HeadOptions } from './head'
import { shellWorkerPlugin } from './shell-worker'
import { renderAppSources, writeSources } from './sources'
import { escapeRegExp, withInstalledSheets } from './installed-sheets'
import { withProseSheet } from './prose-sheet'
import { withTableSheet } from './table-sheet'

/** Not exported (the type budget is full): read it as `Parameters<typeof basalt>[0]`. */
type BasaltOptions = HeadOptions & {
  /** Write `.basalt/sources.css`. Default `true`; `false` for an app that lists its own sources. */
  sources?: boolean
  /**
   * The grammars `CodeBlock` ships, such as `['sql', 'bash']` (aliases such as `ts` count). The others
   * are left out of the build and their fences render plain. Default: all of them.
   */
  codeLanguages?: readonly string[]
}

/** The `basalt-ui` specifier of each composite subpath: what the dep optimizer must not pre-bundle. */
const COMPOSITE_SPECIFIERS = ALLOTMENT.composites.map((dir) => `basalt-ui/${dir}`)

/** The package paths an ejected file reaches by name: core, tokens and the other primitives. */
const OWN_SPECIFIER =
  /['"](basalt-ui\/(?:core\/[a-z0-9-]+(?:\/[a-z0-9-]+)*|tokens|ui\/[a-z0-9-]+))['"]/g

/**
 * What the dep optimizer must leave alone for the ejected files: they import `basalt-ui/core/*`,
 * `basalt-ui/tokens` and sibling primitives by name, and a pre-bundled copy of any of them would be
 * a second instance beside the one the npm composites load from `node_modules` (a second
 * `IntlScope` context). Vite skips optimization only for an exact id here, so each one is listed.
 */
function ejectedSpecifiers(ejected: AppEjects['ejected']): string[] {
  const found = new Set<string>()
  for (const { file } of ejected) {
    if (!existsSync(file)) continue
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(OWN_SPECIFIER)) {
      if (spec !== undefined) found.add(spec)
    }
  }
  return [...found].toSorted()
}

/** What `basalt()` adds to the config for the app's ejects; nothing at all when there are none. */
function ejectConfig(ejects: AppEjects): UserConfig | null {
  if (ejects.ejected.length === 0) return null
  return {
    resolve: {
      alias: ejects.ejected.map(({ name, file }) => ({
        find: new RegExp(`^${escapeRegExp(`basalt-ui/ui/${name}`)}$`),
        replacement: file,
      })),
    },
    ssr: { noExternal: ['basalt-ui'] },
    optimizeDeps: { exclude: [...COMPOSITE_SPECIFIERS, ...ejectedSpecifiers(ejects.ejected)] },
  }
}

/**
 * The client build's split. What the entry imports statically is the first load: it goes into one
 * chunk per vendor group and one `initial` chunk for the rest, since the bundler's own split of an
 * app with many lazy routes preloads hundreds of small files (260 on a 70-route app; a per-visitor
 * request limit blanked it). The vendor chunks stay apart so an app's first build stays under Vite's
 * 500 kB chunk warning and an app release leaves them cached: React and react-dom (about 220 kB
 * raw), the render engines under the primitives, tables and charts, and basalt-ui's tokens and
 * charts. Left to the bundler, one route chunk can hold all of them with the page (Vite 8.4.2:
 * 830 kB for one chart and one table). The lazy engines and charts are split by `entriesAware`, which
 * keeps them out of the first load. No first-load chunk imports back into one that imports it (a
 * `maxSize` cut did, and on Vite 8.0.0 that app threw on load): chunk-layers.ts. No group takes a module that evaluates asynchronously (async-modules.ts): a lazy chunk
 * imports back into the groups, and an entry that awaits one at the top level would never finish.
 * No group takes the entry's own module either (entry-modules.ts): the manifest keeps its entry chunk.
 * An app that sets its own `codeSplitting` or `manualChunks` keeps its own; a library build keeps
 * one.
 */
const REACT_CHUNK = /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/
const ENGINES_CHUNK =
  /node_modules[\\/](?:@base-ui|@ui-sdk|@floating-ui|@tanstack[\\/](?:charts|react-table|table-core|react-virtual|virtual-core)|d3-[a-z-]+)[\\/]/
const CHARTS_CHUNK = /node_modules[\\/]basalt-ui[\\/]dist[\\/](?:tokens|charts)[\\/]/
const INITIAL = ['$initial' as const]
/** The first-load layers below the `initial` catch-all, lowest first. React's group is below them all. */
const LAYERS = [ENGINES_CHUNK, CHARTS_CHUNK]

/**
 * `tags` came with rolldown 1.0.0. A release candidate (Vite 8.0.0) ignores it, and a tagged group
 * would then take the lazy modules too, so there the vendor groups stand alone.
 */
function chunkGroups(
  rolldownVersion: string,
  isApart: (id: string) => boolean,
  layerOf: (id: string) => number | undefined,
) {
  const sync =
    (pattern?: RegExp) =>
    (id: string): boolean =>
      (pattern?.test(id) ?? true) && !isApart(id)
  const react = { name: 'react', test: sync(REACT_CHUNK), priority: 5 }
  const lazy = [
    { name: 'engines', test: sync(ENGINES_CHUNK), priority: 1, entriesAware: true },
    { name: 'charts', test: sync(CHARTS_CHUNK), entriesAware: true },
  ]
  if (!/^[1-9]\d*\.\d+\.\d+$/.test(rolldownVersion)) return [react, ...lazy]
  // A first-load group takes no dependency along: `chunkLayers` places each where no circle can form.
  const first = (name: string, priority: number, layer?: number) => ({
    name,
    test: (id: string): boolean => (layer === undefined || layerOf(id) === layer) && !isApart(id),
    tags: INITIAL,
    priority,
    includeDependenciesRecursively: false,
  })
  return [react, first('engines', 4, 0), first('charts', 3, 1), first('initial', 2), ...lazy]
}

function ownSplitting(output: unknown): boolean {
  return [output]
    .flat()
    .some(
      (o) => typeof o === 'object' && o !== null && ('codeSplitting' in o || 'manualChunks' in o),
    )
}

function vendorChunks(
  options: { build?: { lib?: unknown; rolldownOptions?: { output?: unknown } } },
  rolldownVersion: string,
  isApart: (id: string) => boolean,
  layerOf: (id: string) => number | undefined,
): UserConfig | null {
  const { build } = options
  if (build?.lib !== undefined && build.lib !== false) return null
  if (ownSplitting(build?.rolldownOptions?.output)) return null
  return {
    build: {
      rolldownOptions: {
        output: { codeSplitting: { groups: chunkGroups(rolldownVersion, isApart, layerOf) } },
      },
    },
  }
}

/** The peer failure text: the imports that need each missing peer, then the one command. */
function missingPeersMessage(
  missing: ReadonlyMap<string, string>,
  pkgRoot: string,
  root: string,
): string {
  const declared = declaredPeers(pkgRoot)
  const lines = [...missing].map(([peer, via]) => `  ${via} needs ${peer}`)
  return (
    `basalt-ui: an imported subpath's peer is not installed.\n${lines.join('\n')}\n` +
    `Run: ${peerAddLine(
      root,
      [...missing.keys()].map((peer) => [peer, declared[peer]] as const),
      false,
    )}`
  )
}

/** The `peerDependencies` the installed basalt-ui declares: the spec a missing peer is added at. */
function declaredPeers(pkgRoot: string): Record<string, string> {
  try {
    const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8')) as {
      peerDependencies?: Record<string, string>
    }
    return pkg.peerDependencies ?? {}
  } catch {
    return {}
  }
}

/** The seed failure text; `where` is the install root relative to the Vite root, '' when equal. */
function staleSeedsMessage(stale: AppEjects['ejected'], where: string): string {
  const lines = stale.map(
    ({ name, row }) =>
      `  ${row.path} (${name}@${row.fromVersion}): recorded seedDigest ` +
      `${row.seedDigest?.slice(0, 12)}…, the installed seed differs`,
  )
  return (
    `basalt-ui: an ejected primitive's seed changed in the installed basalt-ui.\n${lines.join('\n')}\n` +
    `Run: basalt-ui sync${where === '' ? '' : ` (in ${where})`}`
  )
}

/**
 * The v3 Vite plugin: fails the build on a missing peer (an `add …` line) or a stale ejected seed
 * (`basalt-ui sync`), aliases ejected primitives, writes `.basalt/sources.css` and owns the head
 * (theme script, theme-color, manifest). A module that imports `basalt-ui/table` also gets
 * `basalt-ui/table.css`, the table tiers, so the app never imports it. `codeLanguages` narrows the
 * grammars `CodeBlock` ships. Full contract: `docs/vite.md`.
 *
 * @useWhen a Vite app imports basalt-ui v3 subpaths, at profile `parts` or `app`
 * @neverWhen the app is not built with Vite; it then lists its own Tailwind sources
 * @instead basaltAstro
 *
 * @example
 * ```ts
 * export default { plugins: [react(), tailwindcss(), basalt({ app: { name: 'Argo' } })] }
 * ```
 */
export function basalt(options: BasaltOptions = {}): PluginOption[] {
  let root = process.cwd()
  let ejects: AppEjects = { installRoot: null, ejected: [] }
  let installed: InstalledConsumer[] = []
  let building = false
  // The modules no group may take: filled when the client's module graph is complete, read when its
  // chunks are cut.
  let apart = new Set<string>()
  let layers: ReadonlyMap<string, number> = new Map()

  const main: Plugin = {
    name: 'basalt',
    enforce: 'pre',
    config(config) {
      root = resolve(config.root ?? process.cwd())
      ejects = appEjects(root)
      const eject = ejectConfig(ejects)
      return { ...eject, resolve: { ...eject?.resolve, dedupe: dedupeBasalt(root) } }
    },
    configEnvironment(name, options, env) {
      return name === 'client' && env.command === 'build'
        ? vendorChunks(
            options,
            this.meta.rolldownVersion,
            (id) => apart.has(id),
            (id) => layers.get(id),
          )
        : null
    },
    configResolved(config) {
      root = config.root
      building = config.command === 'build'
    },
    transform(code, id) {
      const tiers = withTableSheet(code, id) ?? code
      const prose = withProseSheet(tiers, id) ?? tiers
      const next = withInstalledSheets(prose, id, installed) ?? prose
      return next === code ? null : { code: next, map: null }
    },
    buildEnd(error) {
      if (error === undefined && building && this.environment.name === 'client') {
        // Spread, not `Set#union`: Vite 8 also runs on Node 20, which has none.
        apart = new Set([...asyncModules(this), ...entryModules(this)])
        layers = chunkLayers(this, LAYERS)
      }
    },
    buildStart() {
      const pkgRoot = installedPackage(root)
      const graph = packageGraph(pkgRoot)
      const { own, consumers, all } = appImports(root)
      installed = consumers
      const closure = closureOf(all, graph)

      // The app's own imports only: a package's unused entry must not demand its peers.
      const missing = new Map(
        [...requiredPeers(closureOf(own, graph))]
          .filter(([peer]) => !hasPackage(root, peer))
          .toSorted(),
      )
      if (missing.size > 0) this.error(missingPeersMessage(missing, pkgRoot, root))

      const stale = staleEjects(ejects.ejected, pkgRoot)
      if (stale.length > 0) {
        this.error(staleSeedsMessage(stale, relative(root, ejects.installRoot ?? root)))
      }

      if (options.sources === false) return
      const css = renderAppSources({
        appRoot: root,
        pkgRoot,
        closure,
        ejected: ejects.ejected,
        ...(building ? { modules: appModules(root, consumers) } : {}),
      })
      writeSources(root, css)
    },
  }

  const plugins: PluginOption[] = [main, headPlugin(options)]
  if (options.codeLanguages !== undefined) {
    plugins.push(
      codeLanguagesPlugin(options.codeLanguages, (viteRoot) =>
        installedPackage(resolve(viteRoot ?? process.cwd())),
      ),
    )
  }
  const serviceWorker = options.app?.serviceWorker
  if (serviceWorker === 'shell') {
    plugins.push(shellWorkerPlugin())
  } else if (serviceWorker !== undefined && serviceWorker !== false) {
    plugins.push(serviceWorkerPlugins(serviceWorker))
  }
  return plugins
}
