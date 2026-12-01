import { DEFAULT_LOCALE } from '../format/locale'

/**
 * A label an app writes: its text, or a function of the locale that returns it. A function runs
 * when a part reads the label, with the provider's locale, so a catalogue that changes language
 * updates the label without a reload, React Compiler on or off.
 *
 * @useWhen a label comes from a message catalogue: `label: (locale) => i18n.t(msg\`Invoices\`)`,
 *   or a function that reads the active catalogue
 * @neverWhen the text never changes language: a plain string is the same label
 */
export type LazyLabel = string | ((locale: string) => string)

/** A label's text at a locale; without one, at `DEFAULT_LOCALE` like every formatter. */
export function readLabel(label: LazyLabel, locale: string = DEFAULT_LOCALE): string {
  return typeof label === 'function' ? label(locale) : label
}

/**
 * A handle's options with their labels read at `locale`: a field handle names each option through
 * `label(value, locale)` (its `.labels()` may be lazy); any other handle's options stand as written.
 */
export function handleOptions<T>(
  handle: {
    readonly options?: readonly { value: T; label: string }[] | undefined
    readonly label?: unknown
  },
  locale: string,
): readonly { value: T; label: string }[] {
  const options = handle.options ?? []
  const label = handle.label
  if (typeof label !== 'function') return options
  return options.map((option) => ({
    value: option.value,
    label: (label as (value: T, locale: string) => string).call(handle, option.value, locale),
  }))
}

/** `readLabel` over an optional label: `undefined` stays `undefined`. */
export function readOptionalLabel(
  label: LazyLabel | undefined,
  locale: string = DEFAULT_LOCALE,
): string | undefined {
  return label === undefined ? undefined : readLabel(label, locale)
}
