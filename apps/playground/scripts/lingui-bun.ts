/**
 * Bun's side of what `@lingui/vite-plugin` does for the app: the message macros of
 * `apps/playground/src` are compiled, and a `.po` catalogue loads as the compiled messages Lingui
 * reads. The quality matrix and the layout tests bundle with it; `lingui-preload.ts` gives it to
 * `bun test`.
 */
import type { BunPlugin, Loader } from 'bun'
import { dirname, relative, resolve } from 'node:path'

const APP = resolve(import.meta.dirname, '..')
const MACRO = /from ['"]@lingui\/(?:core|react)\/macro['"]/
export const PLAYGROUND_SOURCE = /apps\/playground\/src\/.*\.[jt]sx?$/
export const CATALOGUE = /apps\/playground\/src\/locales\/.*\.po$/

const require_ = (name: string): string => Bun.resolveSync(name, APP)

type Conf = import('@lingui/conf').LinguiConfigNormalized

let config: Promise<Conf> | undefined

/** The app's config, read once: every compiled module and catalogue asks for it. */
function lingui(): Promise<Conf> {
  config ??= import(require_('@lingui/conf')).then((conf: typeof import('@lingui/conf')) =>
    conf.getConfig({ cwd: APP }),
  )
  return config
}

type Api = typeof import('@lingui/cli/api')
let catalogList: ReturnType<Api['getCatalogs']> | undefined

/** `code` with its macros compiled; a module without one is returned as it is. */
export async function compileMacros(code: string, path: string): Promise<string> {
  if (!MACRO.test(code)) return code
  const native = (await import(
    require_('@lingui/native-tools')
  )) as typeof import('@lingui/native-tools')
  const result = await native.transform(code, relative(dirname(path), path), {
    macro: { ...native.mapMacroOptions(await lingui()), descriptorFields: 'all' },
  })
  return result.code
}

export const loaderOf = (path: string): Loader => (path.endsWith('x') ? 'tsx' : 'ts')

/** The module a catalogue compiles to; `rewrite` changes each message first (the pseudo-locale). */
export async function compileCatalogue(
  path: string,
  rewrite?: (message: string) => string,
): Promise<string> {
  const api = (await import(require_('@lingui/cli/api'))) as typeof import('@lingui/cli/api')
  const settings = await lingui()
  catalogList ??= api.getCatalogs(settings)
  const found = api.getCatalogForFile(relative(settings.rootDir, path), await catalogList)
  if (!found) throw new Error(`no catalogue matches ${path}`)
  const { messages } = await found.catalog.getTranslations(found.locale, {
    fallbackLocales: settings.fallbackLocales,
    sourceLocale: settings.sourceLocale,
  })
  const out = rewrite
    ? Object.fromEntries(Object.entries(messages).map(([id, text]) => [id, rewrite(text ?? '')]))
    : messages
  return api.createCompiledCatalog(found.locale, out, { namespace: 'es' }).source
}

export const catalogues = (
  build: Parameters<BunPlugin['setup']>[0],
  rewrite?: (m: string) => string,
) => {
  build.onLoad({ filter: CATALOGUE }, async ({ path }) => ({
    contents: await compileCatalogue(path, rewrite),
    loader: 'js',
  }))
}

/** Macros and catalogues, for a `Bun.build` that has no source plugin of its own. */
export const linguiPlugin: BunPlugin = {
  name: 'playground-lingui',
  setup(build) {
    catalogues(build)
    build.onLoad({ filter: PLAYGROUND_SOURCE }, async ({ path }) => ({
      contents: await compileMacros(await Bun.file(path).text(), path),
      loader: loaderOf(path),
    }))
  },
}
