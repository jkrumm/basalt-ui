/**
 * What `init --profile app --locales en,de` writes beyond the router seeds: the message catalogue
 * the seeds' words come from (Lingui 6, the library `docs/recipes/localise-app.md` names), so a
 * bilingual scaffold passes its own lint and `check`. Pure data and renderers; the step that
 * places the files is `placeLocaleScaffold` in `./router-seeds`.
 *
 * The seeds' messages are English; each catalogue holds them translated where the package ships
 * that language (`basalt-ui/messages/<language>`), else with an empty translation, which
 * `lingui compile --strict` and doctor check 14 refuse until someone translates it.
 */
import { resolve } from 'node:path'

import { isTranslated } from '../../lint/preset'
import { readIfExists } from '../source-text'
import type { Manifest } from '../manifest'

/** The one Lingui version the scaffold installs and `apps/playground` runs (a test holds them equal). */
export const LINGUI_VERSION = '6.12.0'

/** Runtime packages the catalogue wiring imports, saved exact. */
export const LOCALE_RUNTIME: Readonly<Record<string, string>> = {
  '@lingui/core': LINGUI_VERSION,
  '@lingui/react': LINGUI_VERSION,
}

/** Build and CLI packages: the `lingui` bin, the vite plugin and the `.po` formatter `lingui.config.ts` imports. */
export const LOCALE_DEV: Readonly<Record<string, string>> = {
  '@lingui/cli': LINGUI_VERSION,
  '@lingui/format-po': LINGUI_VERSION,
  '@lingui/vite-plugin': LINGUI_VERSION,
}

/** The gate prefix: extract first, so a new or changed message lands in every catalogue and the strict compile refuses it until translated. */
export const LOCALE_GATE = 'lingui extract --clean && lingui compile --strict'

/** The compiled catalogues `lingui compile` writes beside each `.po`: the app loads the `.po`, so they are ignored once, by git, the linter and the formatter. */
export const COMPILED_GLOB = 'locales/*.js'

/** Whether the install ships more than one language: `--locales` of this run, else the manifest's. */
export const translatedInstall = (
  argLocales: readonly string[] | undefined,
  manifest: Pick<Manifest, 'locales'> | null,
): boolean => isTranslated({ locales: argLocales ?? manifest?.locales ?? [] })

/** The path of the catalogues `init` writes, under the app directory `appRel` (`''` is the install root). */
export const scaffoldCatalog = (appRel: string): string =>
  `${appRel === '' ? '' : `${appRel}/`}src/locales/{locale}.po`

/**
 * The manifest's `catalogs` when none of them is the scaffold's own: the app keeps its catalogue
 * elsewhere, so `init` writes no catalogue, no wiring of one and no seed that would read it.
 */
export function keptCatalogs(
  catalogs: readonly string[] | undefined,
  appRel: string,
): readonly string[] | undefined {
  const own = scaffoldCatalog(appRel)
  // `*` stands for one directory or file name, as doctor reads the patterns.
  const covers = (pattern: string): boolean => {
    const shape = pattern
      .replace(/^(?:\.\/)+/, '')
      .split('*')
      .map(escapeRegex)
    return new RegExp(`^${shape.join('[^/]*')}$`).test(own)
  }
  return catalogs?.some(covers) === false ? catalogs : undefined
}

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The language a tag reads words in: its base language, `zh-hans` for Chinese in the simplified
 * script (`zh`, `zh-CN`, not `zh-TW`) and `pt-br` for Brazilian Portuguese (`pt`, `pt-BR`, not `pt-PT`).
 */
const languageOf = (locale: string): string => {
  const language = locale.toLowerCase().split('-')[0] ?? locale
  if (language === 'zh' && new Intl.Locale(locale).maximize().script === 'Hans') return 'zh-hans'
  if (language === 'pt' && new Intl.Locale(locale).maximize().region === 'BR') return 'pt-br'
  return language
}

/** A declared language tag as the package's own message pack names it, for the languages it ships. */
const PACKS: Readonly<Record<string, { specifier: string; key: string }>> = {
  de: { specifier: 'basalt-ui/messages/de', key: 'de' },
  es: { specifier: 'basalt-ui/messages/es', key: 'es' },
  fr: { specifier: 'basalt-ui/messages/fr', key: 'fr' },
  'pt-br': { specifier: 'basalt-ui/messages/pt-br', key: 'ptBR' },
  'zh-hans': { specifier: 'basalt-ui/messages/zh-hans', key: 'zhHans' },
}

/** The pack for the tag, else for its language (`de-AT` reads the German pack), as `renderCatalogue` reads the words. */
const packOf = (locale: string) => PACKS[locale.toLowerCase()] ?? PACKS[languageOf(locale)]

/** The seeds' messages by their English text, then each shipped language's translation (`agent/templates/seed-messages.json`). */
export type SeedMessages = Readonly<Record<string, Readonly<Record<string, string>>>>

/** The table the package ships; empty when the file is missing or unreadable, which leaves every catalogue untranslated. */
export function readSeedMessages(pkgRoot: string): SeedMessages {
  const text = readIfExists(resolve(pkgRoot, 'agent/templates/seed-messages.json'))
  try {
    return text === null ? {} : (JSON.parse(text) as SeedMessages)
  } catch {
    return {}
  }
}

/** A string as a gettext quoted line. */
const quoted = (text: string): string => JSON.stringify(text)

/**
 * `src/locales/<locale>.po`: the messages in the order `lingui extract` writes them, each with its
 * translation: the English text in English, the shipped translation where there is one, else empty.
 * The source language with no shipped translation keeps the English text, so its catalogue is whole.
 */
export function renderCatalogue(locale: string, source: string, messages: SeedMessages): string {
  const language = languageOf(locale)
  const english = language === 'en'
  const entries = Object.keys(messages)
    .toSorted((a, b) => a.localeCompare(b))
    .map((id) => {
      const table = messages[id] ?? {}
      const translated = english ? id : (table[locale.toLowerCase()] ?? table[language])
      const text = translated ?? (locale === source ? id : '')
      return `msgid ${quoted(id)}\nmsgstr ${quoted(text)}\n`
    })
  const header = [
    'msgid ""',
    'msgstr ""',
    '"MIME-Version: 1.0\\n"',
    '"Content-Type: text/plain; charset=utf-8\\n"',
    '"Content-Transfer-Encoding: 8bit\\n"',
    '"X-Generator: @lingui/cli\\n"',
    `"Language: ${locale}\\n"`,
    '',
  ].join('\n')
  return `${header}\n${entries.join('\n')}`
}

/** The languages `init` wrote no translation for: the catalogue holds the messages empty. */
export const untranslated = (locales: readonly string[]): string[] =>
  locales.filter(
    (locale) =>
      languageOf(locale) !== 'en' && packOf(locale) === undefined && locale !== locales[0],
  )

const tuple = (items: readonly string[]): string => `[${items.map((i) => `'${i}'`).join(', ')}]`

/** The `{{…}}` fills of `i18n.ts.tpl` and `lingui.config.ts.tpl` for `locales` (the source language first). */
export function localeVars(locales: readonly string[]): Record<string, string> {
  const packs = locales.flatMap((locale) => {
    const pack = packOf(locale)
    return pack === undefined || locale === locales[0]
      ? []
      : [`  '${locale}': () => import('${pack.specifier}').then((pack) => pack.${pack.key}),`]
  })
  return {
    SOURCE: locales[0] ?? 'en',
    LOCALES: tuple(locales),
    PACKS: packs.join('\n'),
  }
}
