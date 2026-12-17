/**
 * The app's language: the catalogue of each declared language, basalt's own words for it, and the
 * one place the active language lives. `LocalizedProvider` (`localized-provider.tsx`) follows it.
 * `lingui extract` writes the catalogues to `src/locales`; `lingui compile --strict` (in `check`) fails on
 * a message without a translation. Pick the stored choice before the browser's languages by keeping it in
 * the app's `createSyncedState` preferences (docs/recipes/localise-app.md).
 *
 * Scaffold written by `basalt-ui init --locales` to `src/lib/i18n.ts`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { i18n } from '@lingui/core'
import type { MessageDescriptor, Messages } from '@lingui/core'
import { useSyncExternalStore } from 'react'
import type { BasaltMessages, LazyLabel } from 'basalt-ui'
import { messages as sourceMessages } from '../locales/{{SOURCE}}.po'

export const LOCALES = {{LOCALES}} as const
export type Locale = (typeof LOCALES)[number]

/**
 * One lazy chunk per language (Vite splits the template path): an English visit fetches no German.
 * The source language is imported statically above, so it ships with the entry and cannot fail to load.
 */
async function loadCatalogue(locale: Locale): Promise<Messages> {
  if (locale === LOCALES[0]) return sourceMessages
  const catalogue: { messages: Messages } = await import(`../locales/${locale}.po`)
  return catalogue.messages
}

/** basalt's own words (`basalt-ui/messages/<language>`); a language without a pack keeps English. */
const PACKS: Partial<Record<Locale, () => Promise<BasaltMessages>>> = {
{{PACKS}}
}

/** The first of the browser's languages the app ships (`de-AT` reads as `de`), else the source one. */
function initialLocale(): Locale {
  for (const tag of globalThis.navigator?.languages ?? []) {
    const hit = LOCALES.find(
      (locale) =>
        locale.toLowerCase() === tag.toLowerCase() ||
        locale.toLowerCase() === tag.split('-')[0]?.toLowerCase(),
    )
    if (hit !== undefined) return hit
  }
  return LOCALES[0]
}

let current: Locale = initialLocale()
let wanted: Locale = current
const listeners = new Set<() => void>()

export function setLocale(next: Locale): void {
  current = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The language the reader reads in. */
export const useLocale = (): Locale => useSyncExternalStore(subscribe, () => current)

// A typed declaration may read a label while it is built, and the app mounts without waiting on a
// chunk: the source language is active from the first import, with its whole catalogue.
i18n.loadAndActivate({ locale: LOCALES[0], messages: sourceMessages })

/** The language that was activated and basalt's pack for it, when the package ships one. */
export type Activated = { locale: Locale; pack: BasaltMessages | undefined }

/**
 * Loads the catalogue and activates it. A language whose chunk fails to load (offline, a stale
 * deploy) falls back to the source one, which is already in the entry, so this never rejects and the
 * app always mounts. A language whose pack fails keeps basalt's English words. A later switch wins
 * over a slower earlier one.
 */
export async function activateLocale(locale: Locale): Promise<Activated> {
  wanted = locale
  try {
    const [messages, pack] = await Promise.all([
      loadCatalogue(locale),
      PACKS[locale]?.().catch(() => undefined),
    ])
    i18n.load(locale, messages)
    if (wanted === locale) i18n.activate(locale)
    return { locale, pack }
  } catch {
    if (wanted === locale) {
      i18n.activate(LOCALES[0])
      setLocale(LOCALES[0])
    }
    return { locale: LOCALES[0], pack: undefined }
  }
}

/** A lazy label over a message: basalt reads it where it draws, after the switch activated the catalogue. */
export const label =
  (message: MessageDescriptor): LazyLabel =>
  () =>
    i18n._(message)
