/**
 * The router scaffold `init --profile app` writes (`agent/templates/{main,__root,_app,nav,
 * _app-index,_app-pending,_app-error,_app-missing}.tpl`): each seed goes to its destination once, when nothing
 * is there, and is the consumer's from then on (`sync` never reads them). A create-vite `main.tsx`
 * is the one existing file replaced; any other existing entry is left and the template's lines are
 * printed. A Start app (without `--start`), a code-routed app and `basalt.shell: false` get none;
 * with `--start` the app gets the Start host seeds (`__root.start.tpl`, `router.start.tpl`) and no `main.tsx`.
 */
import { readdirSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

import { readBasaltConfig, resolveAppDir } from '../project'
import {
  CODE_ROUTED_NOTE,
  LOCALE_SEED_TEMPLATES,
  ROUTER_SEED_TEMPLATES,
  routerSeedDest,
  routerSeedSkip,
  SHELL_LESS_NOTE,
  START_PROVIDER_HINT,
  START_ROUTER_DEST,
  START_SEED_TEMPLATES,
} from '../router-wiring'
import type { RouterSeedSkip } from '../router-wiring'
import { routePatterns } from '../route-tree'
import { hasDependency, readIfExists } from '../source-text'
import type { Ctx } from './steps'
import { appCatalogs, appName, CSS_ENTRIES, say, translatedApp, writeText } from './steps'
import { isStock } from './stock'
import {
  localeVars,
  readSeedMessages,
  renderCatalogue,
  scaffoldCatalog,
  untranslated,
} from './locales'
import { readManifest, writeManifest } from '../manifest'

/**
 * After the stock entry is replaced, `App.tsx` and `App.css` are imported by nothing. Each one that
 * is create-vite's untouched file is deleted; one that is not is named as dead, never touched.
 */
function dropStockApp(ctx: Ctx, mainDest: string): void {
  const dir = dirname(mainDest)
  const tsx = join(dir, 'App.tsx')
  const css = join(dir, 'App.css')
  const app = readIfExists(resolve(ctx.root, tsx))
  const style = readIfExists(resolve(ctx.root, css))
  const dead: string[] = []
  const remove = (rel: string): void => {
    rmSync(resolve(ctx.root, rel))
    say(`removed ${rel}: create-vite's demo page, nothing imports it now`)
  }
  let appGone = app === null
  if (app !== null && isStock('App.tsx', app)) {
    remove(tsx)
    appGone = true
  } else if (app !== null) dead.push(tsx)
  if (style !== null && appGone && isStock('App.css', style)) remove(css)
  else if (style !== null) dead.push(css)
  if (dead.length > 0)
    say(
      `${dead.join(' and ')} ${dead.length > 1 ? 'are' : 'is'} no longer imported by the entry: delete it or import it`,
    )
}

const SKIP_NOTES: Record<NonNullable<RouterSeedSkip>, string> = {
  start: `TanStack Start app — no router seeds written; ${START_PROVIDER_HINT}.`,
  'code-routed': CODE_ROUTED_NOTE,
  'shell-less': SHELL_LESS_NOTE,
}

/** The seeds to write: [id, dest, template]. A Start host swaps the root route and adds `router.tsx`; it has no `main`. */
export function seedPlan(
  appRel: string,
  start: boolean,
  translated = false,
): [string, string, string][] {
  const seeds = Object.entries(ROUTER_SEED_TEMPLATES).flatMap(
    ([seed, tpl]): [string, string, string][] => {
      const id = seed as keyof typeof ROUTER_SEED_TEMPLATES
      if (start && id === 'main') return []
      const words = !start && translated && id in LOCALE_SEED_TEMPLATES
      const template =
        start && id === 'root'
          ? START_SEED_TEMPLATES.root
          : words
            ? LOCALE_SEED_TEMPLATES[id as keyof typeof LOCALE_SEED_TEMPLATES]
            : tpl
      return [[seed, routerSeedDest(appRel, id), template]]
    },
  )
  if (!start) return seeds
  const router = appRel === '' ? START_ROUTER_DEST : `${appRel}/${START_ROUTER_DEST}`
  return [...seeds, ['router', router, START_SEED_TEMPLATES.router]]
}

/** True when a page file under the app's `routes/` (bar `ignore`, a seed's own dest) already serves `/`: a second one would be a duplicate route. */
function routeServesRoot(ctx: Ctx, appRel: string, ignore?: string): boolean {
  const routes = dirname(routerSeedDest(appRel, 'root'))
  const files = (() => {
    try {
      return readdirSync(resolve(ctx.root, routes), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(relative(resolve(ctx.root, routes), entry.parentPath), entry.name))
    } catch {
      return []
    }
  })()
  const paths = files.map((f) => `${routes}/${f}`).filter((p) => p !== ignore)
  return routePatterns(paths).some((p) => p.length === 0)
}

/**
 * Why the `_app` layout and its nav are not seeded, or null. Once `_app.tsx` exists init laid them out
 * already (a re-run only fills what is missing); before that, a root route the app keeps or a page
 * that already serves `/` would make the seeded layout's `/` a second one, which the router generator rejects.
 */
function layoutSkip(ctx: Ctx, appRel: string, rootSeed: string | undefined): string | null {
  if (readIfExists(resolve(ctx.root, routerSeedDest(appRel, 'app'))) !== null) return null
  const ownRoot = readIfExists(resolve(ctx.root, routerSeedDest(appRel, 'root')))
  if (ownRoot !== null && ownRoot !== rootSeed) return 'the app keeps its own root route'
  return routeServesRoot(ctx, appRel, routerSeedDest(appRel, 'appIndex'))
    ? 'a route file already serves /'
    : null
}

/** The stylesheet the Start root route links, as an import path from `src/routes`: the app's entry in `src` or at its root, else `src/index.css` (`wireApp` writes it). */
function cssEntry(ctx: Ctx, appRel: string): string {
  const inSrc = CSS_ENTRIES.find((f) => readIfExists(resolve(ctx.root, appRel, 'src', f)) !== null)
  if (inSrc !== undefined) return `../${inSrc}`
  const atRoot = CSS_ENTRIES.find((f) => readIfExists(resolve(ctx.root, appRel, f)) !== null)
  return atRoot === undefined ? '../index.css' : `../../${atRoot}`
}

/** A Start host: the files create-vite or a Start starter leaves that nothing mounts, and the dependency the app owns. */
function startTodos(ctx: Ctx, app: { dir: string; rel: string }): void {
  if (!hasDependency(app.dir, '@tanstack/react-start')) {
    ctx.todo.push('add @tanstack/react-start (the app owns it; it needs vite >= 8)')
  }
  const left = ['index.html', 'src/main.tsx']
    .map((f) => (app.rel === '' ? f : `${app.rel}/${f}`))
    .filter((f) => readIfExists(resolve(ctx.root, f)) !== null)
  if (left.length > 0) {
    ctx.todo.push(`delete ${left.join(' and ')}: Start owns the document and the entry`)
  }
  ctx.todo.push('run `vite build` once to write src/routeTree.gen.ts, the first route tree')
}

/** The catalogue wiring besides the seeds: [dest under the app dir, template]; each is written once and is the app's from then on. */
const LOCALE_FILES = [
  ['lingui.config.ts', 'lingui.config.ts.tpl'],
  ['src/po.d.ts', 'po.d.ts.tpl'],
  ['src/lib/i18n.ts', 'i18n.ts.tpl'],
  ['src/lib/localized-provider.tsx', 'localized-provider.tsx.tpl'],
] as const

const LOCALE_NOTE =
  'wire the message catalogue by hand: docs/recipes/localise-app.md (basalt-ui docs localise-app) is the setup guide'

/**
 * The catalogue a bilingual scaffold reads its words from (`./locales`): the config, the `.po`
 * module declaration, the language and provider modules and one catalogue per language, each written
 * once. A nested app records its catalogue path in the manifest, as doctor reads it from there.
 */
function placeLocaleScaffold(ctx: Ctx, app: { rel: string }): void {
  const read = readManifest(ctx.root)
  const manifest = read === null || 'error' in read ? null : read.manifest
  const locales = ctx.args.locales ?? manifest?.locales ?? []
  const vars = localeVars(locales)
  const messages = readSeedMessages(ctx.pkgRoot)
  const at = (path: string): string => (app.rel === '' ? path : `${app.rel}/${path}`)
  for (const [dest, tpl] of LOCALE_FILES) {
    const template = readIfExists(resolve(ctx.pkgRoot, 'agent/templates', tpl))
    if (template === null) {
      ctx.problems.push(`${ctx.pkgRoot} ships no ${tpl}`)
      continue
    }
    const text = template.replace(/\{\{(\w+)\}\}/g, (all, key: string) => vars[key] ?? all)
    if (readIfExists(resolve(ctx.root, at(dest))) !== null) say(`kept ${at(dest)}: it exists`)
    else if (writeText(ctx.root, at(dest), text)) say(`wrote ${at(dest)}`)
  }
  for (const locale of locales) {
    const dest = at(`src/locales/${locale}.po`)
    if (readIfExists(resolve(ctx.root, dest)) !== null) continue
    writeText(ctx.root, dest, renderCatalogue(locale, locales[0] ?? 'en', messages))
    say(`wrote ${dest}`)
  }
  if (manifest !== null && app.rel !== '' && manifest.catalogs === undefined) {
    writeManifest(ctx.root, { ...manifest, catalogs: [scaffoldCatalog(app.rel)] })
  }
  const missing = untranslated(locales)
  if (missing.length > 0) {
    ctx.todo.push(
      `translate the seeds' messages in ${missing.map((l) => at(`src/locales/${l}.po`)).join(', ')}: the package ships no words for ${missing.length > 1 ? 'them' : 'it'}, and \`lingui compile --strict\` refuses an empty one`,
    )
  }
  ctx.localeScaffold = true
}

/**
 * Writes the router seeds of an `app` install and records on `ctx.routerPlugin` whether the app is
 * file-routed (the Vite plugin step reads it). Runs before the Vite config step: that step writes
 * the router plugin, which would turn a code-routed app into a file-routed one.
 */
export function placeRouterSeeds(ctx: Ctx): void {
  if (ctx.args.profile !== 'app') return
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return void ctx.problems.push(app.error)

  const start = ctx.args.start
  const shellLess = readBasaltConfig(app.dir).shell === false
  const skip = start
    ? shellLess
      ? 'shell-less'
      : null
    : (routerSeedSkip(ctx.root, app.rel) ?? (shellLess ? 'shell-less' : null))
  // A Start host registers `tanstackStart()`, which owns the route tree: never `tanstackRouter()`.
  ctx.routerPlugin = !start && (skip === null || skip === 'shell-less')
  if (start) startTodos(ctx, app)
  const translated = translatedApp(ctx)
  const kept = translated ? appCatalogs(ctx) : undefined
  if (kept !== undefined) {
    // Without a root route there are no routes yet, and the router plugin would find none.
    ctx.routerPlugin &&= readIfExists(resolve(ctx.root, routerSeedDest(app.rel, 'root'))) !== null
    return say(
      `no catalogue and no router seeds written: the app keeps its catalogue (${kept.join(', ')}), and the seeds would read the scaffold's (basalt-ui docs localise-app)`,
    )
  }
  if (skip !== null || (translated && start)) {
    if (translated) ctx.todo.push(LOCALE_NOTE)
    if (skip !== null) return say(`skipped the router seeds: ${SKIP_NOTES[skip]}`)
  }
  if (translated && !start) placeLocaleScaffold(ctx, app)

  const name = appName(ctx.root).replace(/[\\']/g, '\\$&')
  const plan = seedPlan(app.rel, start, translated)
  const rootTpl = plan.find(([seed]) => seed === 'root')?.[2]
  const rootSeed = rootTpl && readIfExists(resolve(ctx.pkgRoot, 'agent/templates', rootTpl))
  const layout = layoutSkip(
    ctx,
    app.rel,
    rootSeed
      ? rootSeed
          .replaceAll('{{APP_NAME}}', () => name)
          .replaceAll('{{CSS_ENTRY}}', () => cssEntry(ctx, app.rel))
      : undefined,
  )
  let layoutSkipped = false
  for (const [seed, dest, tpl] of plan) {
    const template = readIfExists(resolve(ctx.pkgRoot, 'agent/templates', tpl))
    if (template === null) {
      ctx.problems.push(`${ctx.pkgRoot} ships no ${tpl}`)
      continue
    }
    const text = template
      .replaceAll('{{APP_NAME}}', () => name)
      .replaceAll('{{CSS_ENTRY}}', () => cssEntry(ctx, app.rel))
    const existing = readIfExists(resolve(ctx.root, dest))
    const reason =
      existing !== null
        ? null
        : seed === 'nav' || seed === 'app'
          ? layout
          : seed === 'appIndex'
            ? (layout ?? (routeServesRoot(ctx, app.rel) ? 'a route file already serves /' : null))
            : null
    if (reason !== null) {
      say(`skipped ${dest}: ${reason}`)
      layoutSkipped = layoutSkipped || layout !== null
    } else if (existing === null) {
      writeText(ctx.root, dest, text)
      say(`wrote ${dest}`)
    } else if (seed === 'main' && isStock('main.tsx', existing)) {
      writeText(ctx.root, dest, text)
      say(`${dest}: replaced create-vite's entry with the router entry`)
      dropStockApp(ctx, dest)
    } else if (existing === text) {
      say(`kept ${dest}: already the seed`)
    } else if (seed === 'main') {
      say(`kept ${dest}: it exists and is not create-vite's entry`)
      ctx.todo.push(`make ${dest} mount the router; the seed is:\n${text}`)
    } else {
      say(`kept ${dest}: it exists`)
    }
  }
  if (layoutSkipped) {
    ctx.todo.push(
      `no _app layout or nav was seeded (${layout}): add them by hand if the app wants the basalt shell`,
    )
  }
}
