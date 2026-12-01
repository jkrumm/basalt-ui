// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:localise-app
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
// #endregion
