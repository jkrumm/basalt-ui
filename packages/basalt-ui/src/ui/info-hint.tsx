import type { ReactElement, ReactNode } from 'react'
import { InfoGlyph } from '../core/info-hint'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const infoHintParts = ['info-hint'] as const

/** The layout-only `className` every hint takes. */
type Layout = {
  /** Layout only (`-my-0.5`). Size, display and stacking belong to the part. */
  className?: string
}

export type InfoHintProps = Layout & {
  /** The popover's title and the glyph's name (`What <label> means`): the word being explained. */
  label: string
  /** The explanation. One or two sentences. */
  children: ReactNode
}

/** The words a glossary defines: a record of term to definition, e.g. a generated `as const` object. */
export type GlossaryEntries = Readonly<Record<string, string>>

/** The terms of a glossary as a caller types them: the key, or the key with its first letter capitalised. */
export type GlossaryTerm<T extends GlossaryEntries> =
  | Extract<keyof T, string>
  | Capitalize<Extract<keyof T, string>>

export type GlossaryHintProps<T extends GlossaryEntries> = Layout & {
  /** A word the glossary defines, in any of the two typed capitalisations; a word it does not define is a type error. */
  term: GlossaryTerm<T>
}

/** What `defineGlossary` returns: the hint bound to its entries. */
export type Glossary<T extends GlossaryEntries> = {
  InfoHint: (props: GlossaryHintProps<T>) => ReactElement
}

const capitalise = (word: string): string => `${word.charAt(0).toUpperCase()}${word.slice(1)}`

/**
 * A small info glyph beside a word or number, with its definition in a popover: it opens on hover
 * after 150 ms, on keyboard focus and on a press (Enter, Space or a tap), and closes on Escape, an
 * outside press or blur; a hover or focus peek also leaves with the pointer. The glyph is named
 * `What <label> means`. Every frame head draws this one glyph for its `info`. For a word a glossary
 * defines, use the `InfoHint` that `defineGlossary` returns: its text is never retyped.
 *
 * The glossary contract: one source file the app owns (its docs' definitions) is turned by an
 * app-side script into an `as const` object of term to definition, committed as generated code;
 * `defineGlossary(GLOSSARY)` binds it, so a word that is not in the source is a type error and a
 * definition cannot drift from the docs. A test that regenerates the file and compares it with the
 * committed one holds the drift. Terms are lower case, a multi-word term is one key (`'held signal'`),
 * the popover title is the term with a capital first letter, and a definition is one or two plain sentences.
 *
 * @useWhen one word or number in a header, a sentence, a toolbar or a label needs its definition one press away
 * @neverWhen the word is in a glossary (use the `InfoHint` from `defineGlossary`), or the definition is the card's own (use `info` on the card)
 * @instead Tooltip, Popover
 *
 * @example
 * <span>Net revenue <InfoHint label="Net revenue">Revenue after refunds, per calendar month.</InfoHint></span>
 */
export function InfoHint({ label, children, className }: InfoHintProps): ReactElement {
  return (
    <InfoGlyph title={label} {...(className !== undefined && { className })}>
      {children}
    </InfoGlyph>
  )
}

/**
 * Declares the app's glossary and returns the `InfoHint` bound to it, so a word is a typed key and
 * its definition is read from one source, never retyped. Throws here, at define time, on an empty
 * definition or on two terms that differ only in case, naming them. The entries are usually an
 * `as const` object generated from the app's docs (the contract is on `InfoHint`).
 *
 * @example
 * export const { InfoHint } = defineGlossary({ errand: 'A step only a person can do.' })
 * // <InfoHint term="Errand" />   // <InfoHint term="Errnd" /> fails to compile
 */
export function defineGlossary<const T extends GlossaryEntries>(entries: T): Glossary<T> {
  const byTerm = new Map<string, { term: string; definition: string }>()
  for (const [term, definition] of Object.entries(entries)) {
    const key = term.toLowerCase()
    if (definition.trim() === '')
      throw new Error(`defineGlossary: "${term}" has an empty definition`)
    const clash = byTerm.get(key)
    if (clash !== undefined)
      throw new Error(`defineGlossary: "${clash.term}" and "${term}" are one term`)
    byTerm.set(key, { term, definition })
  }
  function BoundInfoHint({ term, className }: GlossaryHintProps<T>): ReactElement {
    return (
      <InfoGlyph title={capitalise(term)} {...(className !== undefined && { className })}>
        {byTerm.get(term.toLowerCase())?.definition}
      </InfoGlyph>
    )
  }
  return { InfoHint: BoundInfoHint }
}
