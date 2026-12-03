/**
 * The pseudo-locale of a screenshot or overflow test: every message accented, lengthened and put in
 * brackets, so a label that only fits English shows as cut and a literal no catalogue holds stands out
 * as plain English. Made from the compiled catalogue in the test page, so it needs no extra locale and
 * no catalogue file. Lingui's own `pseudoLocale` option promises no length.
 */
import { en } from '../core/messages'
import type { BasaltMessages } from '../core/messages'

/** A message as Lingui compiles it: a string, or literals and placeholders `[name, type?, options?]`. */
type Compiled = string | readonly Token[]
type Token = string | readonly [name: string, type?: string, options?: unknown]
type TextFunction = (...args: unknown[]) => string

const PLAIN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
const ACCENTED = Array.from('áƀçðéƒĝĥíĵķļɱñóƥǫŕšţúṽŵẋýžÁƁÇÐÉƑĜĤÍĴĶĻṀÑÓƤǪŔŠŢÚṼŴẊÝŽ')
const GROWTH = 1.4
/** The padding's word length, as a long compound: the padded message can still wrap. */
const WORD = 10
/** Rich-text tags (`<0>`) are markup, not text. */
const TAG = /(<\/?\d+\/?>)/

const accent = (text: string): string =>
  text
    .split(TAG)
    .map((part) =>
      TAG.test(part) ? part : part.replace(/[a-z]/gi, (c) => ACCENTED[PLAIN.indexOf(c)]!),
    )
    .join('')

const accentMessage = (message: Compiled): Compiled =>
  typeof message === 'string'
    ? accent(message)
    : message.map((token): Token => {
        if (typeof token === 'string') return accent(token)
        const [name, type, options] = token
        // A plain placeholder and a formatter's style name carry no text; plural and select branches do.
        if (type === undefined || typeof options !== 'object' || options === null) return token
        const branches = Object.entries(options).map(([key, value]) => [
          key,
          key === 'offset' ? value : accentMessage(value as Compiled),
        ])
        return [name, type, Object.fromEntries(branches)]
      })

/** The letters a message prints around its values; a plural or select counts its longest branch. */
function literalLength(message: Compiled): number {
  if (typeof message === 'string')
    return Array.from(
      message
        .split(TAG)
        .filter((p) => !TAG.test(p))
        .join(''),
    ).length
  return message.reduce<number>((total, token) => {
    if (typeof token === 'string') return total + literalLength(token)
    const options = token[2]
    if (typeof options !== 'object' || options === null) return total
    const lengths = Object.entries(options)
      .filter(([key]) => key !== 'offset')
      .map(([, value]) => literalLength(value as Compiled))
    return total + Math.max(0, ...lengths)
  }, 0)
}

/** The padding that brings `length` letters, with the two brackets, to the target. */
function padding(length: number, longest: number): string {
  const missing = Math.max(longest, Math.ceil(length * GROWTH)) - length - 2
  let text = ''
  while (text.length < missing)
    text += ` ${'õ'.repeat(Math.min(WORD, missing - text.length - 1) || 1)}`
  return text
}

/** A function message's output: accented around the string values it was given, which stay as they are. */
function accentAround(text: string, values: readonly string[]): string {
  const value = values.find((v) => v !== '' && text.includes(v))
  if (value === undefined) return accent(text)
  const rest = values.filter((v) => v !== value)
  return text
    .split(value)
    .map((part) => accentAround(part, rest))
    .join(value)
}

function pseudoEntry(message: unknown, longest: unknown): unknown {
  if (typeof message === 'function') {
    return (...args: unknown[]): string => {
      const text = (message as TextFunction)(...args)
      const other = typeof longest === 'function' ? (longest as TextFunction)(...args) : ''
      const values = args.filter((a): a is string => typeof a === 'string')
      return `[${accentAround(text, values)}${padding(text.length, other.length)}]`
    }
  }
  if (message === '') return message
  const compiled = message as Compiled
  const target = literalLength((longest ?? '') as Compiled)
  const pad = padding(literalLength(compiled), target)
  const accented = accentMessage(compiled)
  return typeof accented === 'string' ? `[${accented}${pad}]` : ['[', ...accented, pad, ']']
}

/**
 * ```ts
 * // The test page of a localised app: English, bracketed, accented and at least as long as German.
 * import { i18n } from '@lingui/core'
 * import { pseudoMessages } from 'basalt-ui/testing'
 * import { messages as en } from '#locales/en.po'
 * import { messages as de } from '#locales/de.po'
 * i18n.load('en', pseudoMessages(en, de))
 * i18n.activate('en')
 * ```
 *
 * A copy of a compiled Lingui catalogue with every message accented, in brackets and at least 1.4 times
 * as long, or as long as the same message of `longest` where that is longer. Placeholders, rich-text
 * tags and plural branches survive.
 *
 * @useWhen a browser test must show clipped labels and untranslated literals before a real translation does
 * @neverWhen the app ships to a user: it is a test locale
 * @instead pseudoBasaltMessages
 */
export function pseudoMessages<M extends object>(source: M, longest?: object): M {
  const other = (longest ?? {}) as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(source).map(([id, message]) => [id, pseudoEntry(message, other[id])]),
  ) as M
}

/**
 * ```tsx
 * // In the same test page: the package's own labels, so they do not read as untranslated literals.
 * import { BasaltProvider } from 'basalt-ui'
 * import { pseudoBasaltMessages } from 'basalt-ui/testing'
 * const root = (
 *   <BasaltProvider messages={pseudoBasaltMessages()}>
 *     <App />
 *   </BasaltProvider>
 * )
 * ```
 *
 * basalt-ui's own English labels in the pseudo-locale, for the provider's `messages` prop.
 *
 * @useWhen a test page runs in the pseudo-locale and shows the package's own buttons, headings or empty states
 * @neverWhen the page runs in a real language: pass that language pack instead
 * @instead pseudoMessages
 */
export function pseudoBasaltMessages(): BasaltMessages {
  return pseudoMessages(en)
}
