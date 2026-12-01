/**
 * The playground's language switch. The reader's locale is kept on this device and read above the
 * provider (`localized-provider.tsx`); the Language row of `/settings`, the settings menu entry and the
 * matrix's language cells write it.
 *
 * Two kinds of words follow it. basalt's built-in words come from the shipped message pack of the
 * language, each its own chunk, so an English visit fetches none. The app's own words are English
 * with German for a few: `t(word)` is a lazy label (`LazyLabel` in basalt-ui), which basalt calls with
 * the BasaltProvider's locale, so a label switches in place, with no reload.
 */
import { persisted, useControl } from 'basalt-ui'
import type { BasaltMessages } from 'basalt-ui'
import { z } from 'zod'

/** Each language under its own name, which no pack translates. */
export const LANGUAGES = [
  { value: 'en-GB', label: 'English' },
  { value: 'de-DE', label: 'Deutsch' },
  { value: 'es-ES', label: 'Español' },
  { value: 'fr-FR', label: 'Français' },
  { value: 'zh-Hans', label: '简体中文' },
] as const

export type Locale = (typeof LANGUAGES)[number]['value']

const PACKS: Record<Exclude<Locale, 'en-GB'>, () => Promise<BasaltMessages>> = {
  'de-DE': () => import('basalt-ui/messages/de').then((pack) => pack.de),
  'es-ES': () => import('basalt-ui/messages/es').then((pack) => pack.es),
  'fr-FR': () => import('basalt-ui/messages/fr').then((pack) => pack.fr),
  'zh-Hans': () => import('basalt-ui/messages/zh-hans').then((pack) => pack.zhHans),
}

/** The pack of `locale`; English needs none. */
export const loadPack = (locale: Locale): Promise<BasaltMessages> | null =>
  locale === 'en-GB' ? null : PACKS[locale]()

const GERMAN: Readonly<Record<string, string>> = {
  Tour: 'Rundgang',
  Ledger: 'Buchungen',
  Reading: 'Lesen',
  Grid: 'Raster',
  Payee: 'Empfänger',
  Appearance: 'Darstellung',
  'Switch to light theme': 'Zum hellen Design wechseln',
}

export const localeStore = persisted<Locale>('playground:locale', {
  version: 1,
  initial: 'en-GB',
  schema: z.enum(['en-GB', 'de-DE', 'es-ES', 'fr-FR', 'zh-Hans']),
})

export const setLocale = (next: Locale): void => localeStore.set(next)

export function useLocale(): Locale {
  return useControl(localeStore)[0]
}

/** The text of a label under a locale: a plain string node takes it as it is. */
export function resolveLabel(label: string | ((locale: string) => string), locale: string): string {
  return typeof label === 'string' ? label : label(locale)
}

/** A label that reads German under a German locale and English otherwise. */
export function t(word: string): (locale: string) => string {
  return (locale) => (locale.startsWith('de') ? (GERMAN[word] ?? word) : word)
}
