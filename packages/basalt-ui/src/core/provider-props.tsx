/**
 * The one locale context: `locale`, `timeZone` and `messages`. Every part that formats, parses,
 * sorts or prints a message reads it through `useIntl()`; nothing else carries a locale.
 *
 * This module holds a context and nothing that formats. It imports no `Intl` cache, no message table
 * and no catalog (the messages type is erased), so the provider chunk can carry it inside its 5 KB
 * cap; `useFormat` builds the formatter lazily from these values and `useMessages` merges the
 * overrides over each area's English defaults. `BasaltProvider` renders `IntlScope` with its own
 * `locale`, `timeZone` and `messages` props.
 */
import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_LOCALE } from '../format/locale'
import type { BasaltMessages } from './messages'

export type BasaltIntlProps = {
  /** BCP 47 tag the formatters, parsers, sorts and plural rules read. Default `en`. */
  locale?: string | undefined
  /** IANA zone dates print in. Default `UTC`; `'host'` is the runtime's zone. */
  timeZone?: string | undefined
  /**
   * Overrides over the English defaults, by key; a missing key keeps its English text. A whole
   * language is a shipped pack with its `locale`: `de`, `es`, `fr`, `ptBR` and `zhHans` from
   * `basalt-ui/messages/{de,es,fr,pt-br,zh-hans}` (`locale="zh-Hans"`). Import the one the reader needs
   * (`await import('basalt-ui/messages/de')` to switch), so an app that imports none ships none;
   * spread it under your own overrides: `{ ...de, 'common.save': 'Sichern' }`.
   */
  messages?: Partial<BasaltMessages> | undefined
}

/** What a part reads: `locale` is always resolved; an unset zone reads UTC. */
export type IntlContextValue = BasaltIntlProps & { locale: string }

const IntlContext = createContext<IntlContextValue>({ locale: DEFAULT_LOCALE })

/** The locale, zone and message overrides in force; `en` and UTC outside a provider. Internal. */
export function useIntl(): IntlContextValue {
  return useContext(IntlContext)
}

/**
 * A subtree that formats under its own `locale`, `timeZone` or `messages`: every figure, parser,
 * sort and message below it reads these instead of the provider's. A prop left out keeps the outer
 * value, and `messages` merge key by key. `BasaltProvider` renders one for the whole app.
 *
 * @useWhen one region (a preview, a print view, a fixed-locale page) must format differently from the app
 * @neverWhen the whole app takes one locale and zone (pass them to `BasaltProvider`), or one call needs another zone (pass it to that format call)
 * @instead BasaltProvider
 *
 * @example
 * <IntlScope locale="de-DE" timeZone="Europe/Berlin">
 *   <InvoicePreview />
 * </IntlScope>
 */
export function IntlScope({
  locale,
  timeZone,
  messages,
  children,
}: BasaltIntlProps & { children?: ReactNode }): ReactNode {
  const outer = useIntl()
  const value = useMemo<IntlContextValue>(
    () => ({
      locale: locale ?? outer.locale,
      timeZone: timeZone ?? outer.timeZone,
      messages: { ...outer.messages, ...messages },
    }),
    [outer, locale, timeZone, messages],
  )
  return <IntlContext value={value}>{children}</IntlContext>
}
