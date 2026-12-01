---
name: localise-app
use-when: an app shows its words in several languages and switches between them without a reload
---

Basalt binds no catalogue: the provider's `locale` is the one sink, and every label an app writes (`defineNav`, `defineCommands`, an `Action`, `.labels()`, a column `header`) may be a `LazyLabel`, a function basalt calls with that locale where it draws, React Compiler on or off.
Use Lingui 6 (`@lingui/core`, `@lingui/react`, `@lingui/vite-plugin` with `lingui({ macroTransform: true })`; another bundler or test runner compiles the macros itself): a message is `msg` or `t` over the English text, its id generated; every figure, date and duration goes through `useFormat`, which reads the same locale.
In a component take `t` and `<Trans>` from `useLingui` (`@lingui/react/macro`) under one `I18nProvider`; a helper that is handed `t` calls it with a `msg` descriptor, never as a tag: no macro compiles that tag and it prints nothing.
Switch by activating first: `loadAndActivate` the catalogue, then set the provider's `locale`, so a lazy label reads the active language; `<html lang>` follows the provider.
An app that keeps plain-string labels activates the language before it imports the modules that declare them, and a switch reloads the page.
Pick the language in this order: the path, the stored choice, the browser's `navigator.languages`, the default; keep the stored choice in the app's `createSyncedState` preferences so it follows the reader.
Put the language in the path with the router's `rewrite` option below, never an optional path param: the nav and `Peek` match the router's own path, so `/de/runs` is `/runs` to both.
A message is one whole sentence: never join fragments, and write a count as an ICU plural (`plural(n, { one: '# run', other: '# runs' })`).
Load one catalogue per language and feature (Lingui `catalogs`), each a lazy import; the root route's `beforeLoad` adds a route's before it renders.
Keep one glossary file per app (each term, what it means, its word per language) that translators and agents read first, and check a translation by translating it back. A label a library part cannot take lazily arrives as data (`PageBar` `tabs.labels`).
Declare the languages (`basalt-ui init --locales en,de`, or the manifest's `locales`, then `sync`): lint then refuses literal text (`react/jsx-no-literals`, `basalt/label-literal`). Lingui's `lingui/no-unlocalized-strings` (`eslint-plugin-lingui` under oxlint's `jsPlugins`) also reads strings outside both. A brand, a unit or a code sample is a constant imported from one untranslated module, or a waiver that says why (a line of `.basalt/record.txt`).
Compile strictly inside the gate (`"check": "lingui compile --strict && …"`): `basalt-ui doctor` fails on an empty or missing message, a `check` without that compile and a `BasaltProvider` whose `locale` is absent or a literal.
Doctor reads `src/locales/{locale}.po`; another layout, one catalogue per feature included, is the manifest's `catalogs`: path patterns (`.po` or `.json`) with `{locale}` and `*`.
An app's own control names an option with `handle.label(value, useFormat().locale)`; a native menu passes `locale` to `toMenuTemplate`.

```ts
import { i18n } from '@lingui/core'
import type { MessageDescriptor, Messages } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import type { LocationRewrite } from '@tanstack/react-router'
import type { LazyLabel } from 'basalt-ui'
import { defineCommands } from 'basalt-ui/shell'

const isLanguage = (segment = '') => ['en', 'de', 'es', 'fr', 'zh'].includes(segment)
// The router's `rewrite`: `/de/runs` is the route `/runs`, and every link it builds carries the prefix.
export const localePrefix: LocationRewrite = {
  input: ({ url }) => {
    const first = url.pathname.split('/')[1]
    if (isLanguage(first)) url.pathname = url.pathname.slice(3) || '/'
    return url
  },
  output: ({ url }) =>
    new URL(`/${i18n.locale}${url.pathname}${url.search}${url.hash}`, url.origin),
}

// Activate the language's catalogue first, then hand the provider its locale: the one sink.
export async function switchLanguage(
  next: string,
  load: () => Promise<Messages>,
  set: (l: string) => void,
) {
  i18n.loadAndActivate({ locale: next, messages: await load() })
  set(next)
}

// A typed declaration may read a label while it is built (`col()` does), so start in English.
i18n.loadAndActivate({ locale: 'en', messages: {} })
// A lazy label: basalt reads it where it draws, after the switch activated the catalogue.
const label =
  (message: MessageDescriptor): LazyLabel =>
  () =>
    i18n._(message)
export const COMMANDS = defineCommands({
  'runs.start': { label: label(msg`Start run`), group: label(msg`Runs`), run: () => undefined },
})
```
