/**
 * The playground's language switch. The reader's locale is kept on this device and read above the
 * provider (`localized-provider.tsx`); the Language row of `/settings`, the settings menu entry and the
 * matrix's language cells write it.
 *
 * Two kinds of words follow it. basalt's built-in words come from the shipped message pack of the
 * language, each its own chunk, so an English visit fetches none. The app's own words are messages
 * of Lingui 6 catalogues (`lingui.config.ts`, `catalogues.ts`): in a component `useLingui`, `t` and
 * `<Trans>`; in a typed declaration `label(msg\`…\`)`, a lazy label basalt calls where it draws.
 * `GLOSSARY.md` holds the terms and how a translation is checked.
 */
import { i18n } from '@lingui/core'
import type { MessageDescriptor } from '@lingui/core'
import { persisted, useControl } from 'basalt-ui'
import type { BasaltMessages, LazyLabel } from 'basalt-ui'
import { z } from 'zod'
import { messages as enForms } from '../locales/forms/en.po'
import { messages as enKit } from '../locales/kit/en.po'
import { messages as enReach } from '../locales/reach/en.po'
import { messages as enRef } from '../locales/ref/en.po'
import { messages as enShell } from '../locales/shell/en.po'
import { messages as enTour } from '../locales/tour/en.po'
import { CATALOGUES } from './catalogues'
import type { Group, Language } from './catalogues'

/** Each language under its own name, which no pack translates. */
export const LANGUAGES = [
  // oxlint-disable-next-line basalt/label-literal -- a language names itself in its own tongue
  { value: 'en-GB', label: 'English' },
  // oxlint-disable-next-line basalt/label-literal -- a language names itself in its own tongue
  { value: 'de-DE', label: 'Deutsch' },
  // oxlint-disable-next-line basalt/label-literal -- a language names itself in its own tongue
  { value: 'es-ES', label: 'Español' },
  // oxlint-disable-next-line basalt/label-literal -- a language names itself in its own tongue
  { value: 'fr-FR', label: 'Français' },
  // oxlint-disable-next-line basalt/label-literal -- a language names itself in its own tongue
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

const LANGUAGE_OF: Record<Locale, Language> = {
  'en-GB': 'en',
  'de-DE': 'de',
  'es-ES': 'es',
  'fr-FR': 'fr',
  'zh-Hans': 'zh-Hans',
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

// A typed declaration reads its labels while it is built (`col()` and `defineControls` options do), at the
// first import, before any route's group has loaded. So every English group is active from the first import:
// a production build strips the source text, and a read with no catalogue entry is an uncompiled-message warning.
// Only English is in the entry; the other languages stay lazy per group.
i18n.loadAndActivate({
  locale: 'en',
  messages: { ...enShell, ...enTour, ...enRef, ...enForms, ...enReach, ...enKit },
})

/** The groups the app has shown, and the language their catalogues are wanted in. */
const shown = new Set<Group>(['shell'])
let wanted: Language = 'en'

async function load(group: Group, language: Language): Promise<void> {
  const { messages } = await CATALOGUES[group][language]()
  i18n.load(language, messages)
}

/** Adds a route's catalogue; the router waits for it before the route renders. */
export async function loadGroup(group: Group): Promise<void> {
  shown.add(group)
  await load(group, wanted)
}

/** Loads the shown groups in the locale's language, then makes it the active one. */
export async function activateLocale(locale: Locale): Promise<void> {
  const language = LANGUAGE_OF[locale]
  wanted = language
  await Promise.all([...shown].map((group) => load(group, language)))
  // A later switch wins over a slower earlier one.
  if (wanted === language) i18n.activate(language)
}

/**
 * A lazy label over a message: basalt reads it where it draws, after the switch activated the
 * catalogue. For a field a basalt declaration types as `LazyLabel`.
 */
export const label =
  (message: MessageDescriptor): LazyLabel =>
  () =>
    i18n._(message)

/** The text of a label under a locale: a plain string node takes it as it is. */
export function resolveLabel(value: string | LazyLabel, locale: string): string {
  return typeof value === 'string' ? value : value(locale)
}
