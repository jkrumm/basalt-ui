/**
 * `BasaltProvider` in the reader's language (`i18n.ts`). English renders at once from `PAGE_FORMAT`;
 * another language waits for its pack on the first load, and keeps the shown one while a switch loads.
 */
import type { BasaltMessages, BasaltProviderProps } from 'basalt-ui'
import { BasaltProvider } from 'basalt-ui/router'
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { loadPack, useLocale } from './i18n'
import type { Locale } from './i18n'
import { PAGE_FORMAT } from './page-format'

type Loaded = { locale: Locale; messages: BasaltMessages }

export function LocalizedProvider(props: BasaltProviderProps): ReactElement | null {
  const locale = useLocale()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  useEffect(() => {
    let current = true
    void loadPack(locale)?.then((messages) => {
      if (current) setLoaded({ locale, messages })
    })
    return () => {
      current = false
    }
  }, [locale])
  if (locale !== 'en-GB' && loaded === null) return null
  const translated = locale === 'en-GB' ? null : loaded
  return <BasaltProvider {...props} {...PAGE_FORMAT} {...translated} />
}
