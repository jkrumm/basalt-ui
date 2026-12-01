/**
 * The messages for a page mounted on its own (a layout fixture, a component test): the source
 * language, with no stored locale and no catalogue to wait for. The app mounts `LocalizedProvider`.
 */
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import type { ReactElement, ReactNode } from 'react'
import './i18n'

export function WordsProvider({ children }: { children: ReactNode }): ReactElement {
  return <I18nProvider i18n={i18n}>{children}</I18nProvider>
}
