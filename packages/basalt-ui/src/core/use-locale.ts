import { useIntl } from './provider-props'

/**
 * The provider's locale, for a primitive that reads typed numbers or matches text. Its own module
 * because an ejected primitive imports it, while the context beside it stays private.
 *
 * @useWhen an ejected primitive hands a locale to a Base UI root or an `Intl` call.
 * @neverWhen a part prints a figure or a date: take `useFormat`.
 */
export function useLocale(): string {
  return useIntl().locale
}
