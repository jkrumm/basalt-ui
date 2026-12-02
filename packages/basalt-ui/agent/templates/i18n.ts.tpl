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

export const LOCALES = {{LOCALES}} as const
export type Locale = (typeof LOCALES)[number]

/** One lazy chunk per language (Vite splits the template path): an English visit fetches no German. */
async function loadCatalogue(locale: Locale): Promise<Messages> {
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

// A typed declaration may read a label while it is built, before any catalogue has loaded: the
// source language is active from the first import, so that read gives the source text.
i18n.loadAndActivate({ locale: LOCALES[0], messages: {} })

/** Loads the catalogue and activates it; resolves basalt's pack for the language, or nothing. A later switch wins over a slower earlier one. */
export async function activateLocale(locale: Locale): Promise<BasaltMessages | undefined> {
  wanted = locale
  const [messages, pack] = await Promise.all([loadCatalogue(locale), PACKS[locale]?.()])
  i18n.load(locale, messages)
  if (wanted === locale) i18n.activate(locale)
  return pack
}

/** A lazy label over a message: basalt reads it where it draws, after the switch activated the catalogue. */
export const label =
  (message: MessageDescriptor): LazyLabel =>
  () =>
    i18n._(message)
