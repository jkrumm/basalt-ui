/**
 * The messages for a page mounted on its own (a layout fixture, a component test): the source
 * language with every group loaded, and no stored locale. The app mounts `LocalizedProvider`.
 */
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import type { ReactElement, ReactNode } from 'react'
import { CATALOGUES } from './catalogues'
import { loadGroup } from './i18n'

// A message with a value reads its compiled text, so the catalogues load before the first render.
await Promise.all((Object.keys(CATALOGUES) as Array<keyof typeof CATALOGUES>).map(loadGroup))

export function WordsProvider({ children }: { children: ReactNode }): ReactElement {
  return <I18nProvider i18n={i18n}>{children}</I18nProvider>
}
