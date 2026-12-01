/**
 * `BasaltProvider` in the reader's language (`i18n.ts`). English renders at once from `PAGE_FORMAT`;
 * another language waits for its pack on the first load, and a switch keeps the shown language until
 * the next pack has loaded, so the tree never unmounts after its first render.
 */
import type { BasaltMessages, BasaltProviderProps } from 'basalt-ui'
import { BasaltProvider } from 'basalt-ui/router'
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { loadPack, useLocale } from './i18n'
import type { Locale } from './i18n'
import { PAGE_FORMAT } from './page-format'

type Shown = { locale?: Locale; messages?: BasaltMessages }

/** English sets nothing over `PAGE_FORMAT`. */
const ENGLISH: Shown = {}

export function LocalizedProvider(props: BasaltProviderProps): ReactElement | null {
  const locale = useLocale()
  const [held, setHeld] = useState<Shown | null>(locale === 'en-GB' ? ENGLISH : null)
  // English needs no pack: it is held at once, so the next switch keeps showing it while it loads.
  if (locale === 'en-GB' && held !== ENGLISH) setHeld(ENGLISH)
  useEffect(() => {
    let current = true
    void loadPack(locale)?.then((messages) => {
      if (current) setHeld({ locale, messages })
    })
    return () => {
      current = false
    }
  }, [locale])
  const shown = locale === 'en-GB' ? ENGLISH : held
  if (shown === null) return null
  return <BasaltProvider {...props} {...PAGE_FORMAT} {...shown} />
}
