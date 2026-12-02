/**
 * `BasaltProvider` in the reader's language (`i18n.ts`). The first render waits for that language's
 * catalogue, and a switch keeps the shown language until the next one has loaded, so the tree never
 * unmounts after its first render. The catalogue is activated before the provider gets the locale,
 * so a lazy label reads the active language.
 *
 * Scaffold written by `basalt-ui init --locales` to `src/lib/localized-provider.tsx`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import type { BasaltMessages, BasaltProviderProps } from 'basalt-ui'
import { BasaltProvider } from 'basalt-ui/router'
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { activateLocale, useLocale } from './i18n'
import type { Locale } from './i18n'

type Shown = { locale: Locale; messages: BasaltMessages | undefined }

export function LocalizedProvider(props: BasaltProviderProps): ReactElement | null {
  const locale = useLocale()
  const [shown, setShown] = useState<Shown | null>(null)
  useEffect(() => {
    let current = true
    void activateLocale(locale).then((messages) => {
      if (current) setShown({ locale, messages })
    })
    return () => {
      current = false
    }
  }, [locale])
  if (shown === null) return null
  return (
    <I18nProvider i18n={i18n}>
      <BasaltProvider
        {...props}
        locale={shown.locale}
        {...(shown.messages !== undefined && { messages: shown.messages })}
      />
    </I18nProvider>
  )
}
