---
name: localise-app
use-when: an app shows its words in several languages and switches between them without a reload
---

Basalt binds no catalogue: the provider's `locale` is the one sink, and every label an app writes (`defineNav`, `defineCommands`, an `Action`, `.labels()`, a column `header`) may be a `LazyLabel`, a function basalt calls with that locale where it draws, React Compiler on or off. Use Lingui 6 (`@lingui/core`, `@lingui/react`, `@lingui/vite-plugin` with `lingui({ macroTransform: true })`; another bundler or test runner compiles the macros itself): a message is `msg` or `t` over the English text, its id generated; every figure, date and duration goes through `useFormat`, which reads the same locale.
In a component take `t` and `<Trans>` from `useLingui` (`@lingui/react/macro`) under one `I18nProvider`; a helper that is handed `t` calls it with a `msg` descriptor, never as a tag: no macro compiles that tag and it prints nothing. Switch by activating first: `loadAndActivate` the catalogue, then set the provider's `locale`, so a lazy label reads the active language; `<html lang>` follows the provider. An app that keeps plain-string labels activates the language before it imports the modules that declare them, and a switch reloads the page.
Pick the language in this order: the path, the stored choice, the browser's `navigator.languages`, the default; keep the stored choice in the app's `createSyncedState` preferences so it follows the reader. Put the language in the path with the router's `rewrite` option below, never an optional path param: the nav and `Peek` match the router's own path, so `/de/runs` is `/runs` to both.
A message is one whole sentence: never join fragments, and write a count as an ICU plural (`plural(n, { one: '# run', other: '# runs' })`). Load one catalogue per language and feature (Lingui `catalogs`), each a lazy import except the source language's shell catalogue, which is imported statically so a failed chunk has a fallback that cannot fail too; the root route's `beforeLoad` adds a route's before it renders.
Keep one glossary file per app (each term, what it means, its word per language) that translators and agents read first, and check a translation by translating it back. A label a library part cannot take lazily arrives as data (`PageBar` `tabs.labels`).
Setup: `basalt-ui init --profile app --locales en,de` (the source language first) wires a new app: Lingui at a pinned version (`@lingui/core`, `@lingui/react`, `@lingui/cli`, `@lingui/format-po`, `@lingui/vite-plugin`), `lingui.config.ts`, the Vite plugin before `react()`, `src/po.d.ts` for `*.po`, one `src/locales/<language>.po` each (the seeds' words translated where the package ships the language, else empty until someone translates them), a `LocalizedProvider` that loads the catalogue before it mounts (the source language's catalogue is imported statically, the others lazily, and a language whose chunk fails to load shows the source one), and seeds that take their words from it.
An app that exists takes the same command: it writes only what is missing and keeps your files, so mount `LocalizedProvider` (`src/lib/localized-provider.tsx`) in place of `BasaltProvider`, add `lingui({ macroTransform: true })` to the Vite config and move each literal into a message. Compiled `src/locales/*.js` is the CLI's output: init lists it in `.gitignore`, `.oxfmtrc.json` and `.oxlintrc.json` `ignorePatterns` once, and the edit hook and doctor accept a path `ignorePatterns` names.
With two or more `locales` lint refuses literal text (`react/jsx-no-literals`, `basalt/label-literal`); `lingui/no-unlocalized-strings` (`eslint-plugin-lingui` under oxlint's `jsPlugins`) also reads strings outside both. A brand, a unit or a code sample is a constant imported from one untranslated module, or a waiver that says why (a line of `.basalt/record.txt`). A `site` root beside the app has no catalogue: its words modules go in the manifest's `wordModules` (`docs/astro.md`).
Gate: `"check": "lingui extract --clean && lingui compile --strict && …"`: the extract puts a new or changed message into every catalogue empty and the strict compile fails on it; `basalt-ui doctor` fails on a `check` without that pair, an empty or missing message and a `BasaltProvider` whose `locale` is absent or a literal. It reads `src/locales/{locale}.po`; another layout, one catalogue per feature included, is the manifest's `catalogs`: path patterns (`.po` or `.json`) with `{locale}` and `*`. `init --catalogs '<pattern>'` writes it; when no pattern is the app's own `src/locales/{locale}.po`, `init` writes no catalogue, wiring or router seed, so the app mounts its provider and starts `check` with its catalogue step itself. A language registered before it is translated goes in `locales` and in the manifest's `partialLocales` (never the source one), with `fallbackLocales: { default: '<source>' }` in `lingui.config.ts` so the strict compile passes: doctor still requires its catalogue files and holds every other language complete.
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

// Catalogue first, then the provider's locale (the one sink). The later of two switches wins.
let wanted = ''
export async function switchLanguage(
  next: string,
  load: () => Promise<Messages>,
  set: (l: string) => void,
) {
  wanted = next
  const messages = await load()
  if (wanted !== next) return
  i18n.loadAndActivate({ locale: next, messages })
  set(next)
}

// `col()` may read a label while a declaration is built, so start in English.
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
