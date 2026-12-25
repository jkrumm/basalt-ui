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
// #endregion
