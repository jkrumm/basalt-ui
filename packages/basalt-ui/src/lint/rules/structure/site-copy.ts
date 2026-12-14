/**
 * `basalt/site-copy`: the words of a content site, read where the site keeps them. A words module is
 * a `.ts` or `.js` file named `words`, `untranslated`, `site` or `strings` (`strings.landing.ts`
 * included). A file with a `.de.`, `.es.`, `.fr.`, `.pt-br.` or `.zh.` segment is a translation and
 * is not read: the lists below are English.
 *
 * Two forms. `heading` reads the string, template or array of them under `heading`, `headline` or
 * `title` in an object literal, outside a const named `HEAD` or `META` (the document title): at most
 * six words, one sentence, no trailing period, no `;`, em dash or `, not ` turn. `copy` reads every
 * string and template in the file for the "Not X. Y." shape, a second-person metaphor, a slop word
 * and banned filler. Module specifiers, property names, URLs and paths are not words.
 *
 * Known limits: a heading held in a const and named under the key, returned by a helper or written in
 * a `.astro` or `.mdx` file is not read, and a template hole counts as one word.
 */
import { isTestFile, TEMPLATE_HOLE } from '../../factory'
import type { Node, Visitor } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { child, children, nameOf, stringOf, unwrapped } from './ast'

const WORDS_FILE = /^(?:words|untranslated|site|strings(?:\.[\w-]+)*)\.[cm]?[jt]s$/
const TRANSLATION = /\.(?:de|es|fr|pt-br|zh)\./

const isWordsFile = (context: object): boolean => {
  const host = context as { physicalFilename?: string; filename?: string }
  const path = (host.physicalFilename ?? host.filename ?? '').replaceAll('\\', '/')
  const name = path.slice(path.lastIndexOf('/') + 1)
  return WORDS_FILE.test(name) && !TRANSLATION.test(name)
}

const HEADING_KEYS: ReadonlySet<string> = new Set(['heading', 'headline', 'title'])
const DOCUMENT_CONSTS: ReadonlySet<string> = new Set(['HEAD', 'META'])
const MAX_WORDS = 6

const HEADING_FAULTS: readonly (readonly [RegExp, string])[] = [
  [/\.$/, 'a trailing period'],
  [/;/, 'a semicolon'],
  [/—/, 'an em dash'],
  [/, not /i, 'a ", not" turn'],
  [/[.!?]["'”’)]*\s+["'“‘(]*\p{Lu}/u, 'a second sentence'],
  [/^(?:Nobody|Not even)\b/i, 'a "Nobody" or "Not even" opening'],
]

const NOT_X_Y = /(?:^|[.!?]\s)Not [^.!?]{1,60}\.\s+\p{Lu}/u
const PHRASES: readonly RegExp[] = [
  // Second-person metaphors.
  /\bunder your thumb\b/i,
  /\bat your fingertips\b/i,
  /\bin your pocket\b/i,
  /\bin the palm of your hand\b/i,
  /\bhas your back\b/i,
  /\bspeaks your language\b/i,
  /\bmeets you where you are\b/i,
  // Words that describe instead of show (basalt-landing, references/copy.md).
  /\bpowerful(?:ly)?\b/i,
  /\bseamless(?:ly)?\b/i,
  /\bmodern\b/i,
  /\bbeautiful(?:ly)?\b/i,
  /\brobust\b/i,
  /\beffortless(?:ly)?\b/i,
  /\bnext-generation\b/i,
  /\brevolutioni[sz](?:e[sd]?|ing)\b/i,
  /\bunlock(?:s|ed|ing)?\b/i,
  /\bsupercharg(?:e[sd]?|ing)\b/i,
  /\bgame-changing\b/i,
  // Banned filler (basalt-site, rubric-site.md).
  /\bwelcome to\b/i,
  /\bat a glance\b/i,
  /\bin today['’]s world\b/i,
  /\bhere you can see\b/i,
  /\bclick here\b/i,
  /\blearn more\b/i,
]

/** A link target, not words: `/unlock`, `https://…`, `#learn-more`, `./modern`. */
const TARGET = /^(?:(?:https?:|mailto:)\S*|(?:\.{0,2}\/|#)\S*)$/

/** The text of a string or template, its holes marked; anything else is opaque. */
function textOf(node: Node | undefined): string | undefined {
  const value = unwrapped(node)
  if (value?.type === 'TemplateLiteral') {
    return children(value, 'quasis')
      .map((quasi) => (quasi['value'] as { cooked?: string | null }).cooked ?? '')
      .join(TEMPLATE_HOLE)
  }
  return stringOf(value)
}

/** A heading may be one string or its lines as an array. */
function headingText(node: Node | undefined): string | undefined {
  const value = unwrapped(node)
  if (value?.type !== 'ArrayExpression') return textOf(value)
  const lines = children(value, 'elements').flatMap((element) => textOf(element) ?? [])
  return lines.length === 0 ? undefined : lines.join(' ')
}

const keyOf = (property: Node): string | undefined => {
  if (property['computed'] === true) return undefined
  const key = child(property, 'key')
  return nameOf(key) ?? stringOf(key)
}

const inDocumentConst = (node: Node): boolean => {
  for (let at = node['parent'] as Node | undefined; at; at = at['parent'] as Node | undefined) {
    if (at.type !== 'VariableDeclarator') continue
    if (DOCUMENT_CONSTS.has(nameOf(child(at, 'id')) ?? '')) return true
  }
  return false
}

const quoted = (text: string): string => `"${text.length > 60 ? `${text.slice(0, 57)}...` : text}"`

function headingFaults(text: string): string[] {
  const words = text
    .split(/\s+/)
    .filter((word) => word.includes(TEMPLATE_HOLE) || /[\p{L}\p{N}]/u.test(word)).length
  return [
    ...(words > MAX_WORDS ? [`${words} words`] : []),
    ...HEADING_FAULTS.flatMap(([pattern, fault]) => (pattern.test(text) ? [fault] : [])),
  ]
}

const NEXT = 'A reasoned per-line waiver where the words are a brand name or a quotation'

const heading: AstForm = {
  id: 'heading',
  fix: 'Name the thing in at most 6 words, without a period or a second clause ("Mobile ready", "Private votes")',
  next: NEXT,
  fixture: 'site-copy/heading.ts',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context) || !isWordsFile(context)) return {}
    return {
      Property(node) {
        if (node['parent'] === undefined || (node['parent'] as Node).type !== 'ObjectExpression') {
          return
        }
        if (!HEADING_KEYS.has(keyOf(node) ?? '') || inDocumentConst(node)) return
        const value = child(node, 'value')
        const text = headingText(value)?.trim()
        if (value === undefined || text === undefined) return
        const faults = headingFaults(text)
        if (faults.length > 0) report(value, `heading ${quoted(text)} (${faults.join(', ')})`)
      },
    }
  },
}

/** A module specifier, a property name or a literal type: written for the compiler. */
const isMachine = (node: Node): boolean => {
  const parent = node['parent'] as Node | undefined
  if (parent === undefined) return false
  if (parent.type === 'Property') return parent['key'] === node && parent['computed'] !== true
  if (parent.type === 'TSLiteralType') return true
  return parent['source'] === node
}

const copy: AstForm = {
  id: 'copy',
  fix: 'Say the plain fact, what the thing is or does: drop the "Not X. Y." turn, the metaphor or the filler word',
  next: NEXT,
  fixture: 'site-copy/copy.ts',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context) || !isWordsFile(context)) return {}
    const check = (node: Node, text: string): void => {
      if (TARGET.test(text)) return
      const found = PHRASES.flatMap((pattern) => pattern.exec(text)?.[0] ?? [])
      if (NOT_X_Y.test(text)) found.unshift('Not X. Y.')
      if (found.length > 0) report(node, found.map((hit) => `"${hit}"`).join(', '))
    }
    return {
      Literal(node) {
        const text = stringOf(node)
        if (text !== undefined && !isMachine(node)) check(node, text)
      },
      TemplateLiteral(node) {
        for (const quasi of children(node, 'quasis')) {
          check(quasi, (quasi['value'] as { cooked?: string | null }).cooked ?? '')
        }
      },
    }
  },
}

export const siteCopyRules = defineRules({
  'site-copy': {
    family: 'structure',
    profiles: ['site'],
    zonesOff: ['vendored'],
    grace: true,
    defect:
      'owner 2026-12-14: agents build long, sloppy titles ("Your card sits under your thumb" for "Mobile ready"); five of eight basalt-ui.com h2s broke the 8-word cap and no rule read a words module',
    forms: [heading, copy],
  },
})
