/**
 * The playground's words in two languages. English is the source text and the default; German is the
 * second. `t(word)` is a lazy label (`LazyLabel` in basalt-ui): basalt calls it with the BasaltProvider's
 * locale, so a label switches in place, with no reload. `main.tsx` reads the locale above the provider;
 * nothing is persisted.
 */
import { useSyncExternalStore } from 'react'

export type Locale = 'en-GB' | 'de-DE'

const GERMAN: Readonly<Record<string, string>> = {
  Tour: 'Rundgang',
  Ledger: 'Buchungen',
  Reading: 'Lesen',
  Grid: 'Raster',
  Payee: 'Empfänger',
  Appearance: 'Darstellung',
  'Switch to light theme': 'Zum hellen Design wechseln',
}

let current: Locale = 'en-GB'
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setLocale(next: Locale): void {
  current = next
  for (const listener of listeners) listener()
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, () => current)
}

/** The text of a label under a locale: a plain string node takes it as it is. */
export function resolveLabel(label: string | ((locale: string) => string), locale: string): string {
  return typeof label === 'string' ? label : label(locale)
}

/** A label that reads German under a German locale and English otherwise. */
export function t(word: string): (locale: string) => string {
  return (locale) => (locale.startsWith('de') ? (GERMAN[word] ?? word) : word)
}
