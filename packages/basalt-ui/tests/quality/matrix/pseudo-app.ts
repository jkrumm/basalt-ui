/**
 * The app's own strings in the pseudo-locale. A literal in the source is rewritten at build time: what
 * the literal-text guards call text is what grows (JSX text, a string in a JSX child, a string on a
 * text prop, a string in a label field of an object; a key such as `value`, `id` or `key` is left
 * alone). A message of the playground's catalogue grows where the catalogue loads (`pseudoMessage`),
 * so its macros and `<Trans>` are not rewritten: that would change the message's generated id.
 */
import ts from 'typescript'

import { isLabelField, RESTRICTED_PROPS } from '../../../src/lint/rules/structure/label-literal'
import { pseudo } from './pseudo-messages'

const PROPS: ReadonlySet<string> = new Set(RESTRICTED_PROPS)
const LABEL_SUFFIX = /[a-z](?:Label|Title|Placeholder|Message|Description)$/
const isTextName = (name: string): boolean => PROPS.has(name) || LABEL_SUFFIX.test(name)
const LETTER = /\p{L}/u
const ENTITY = /(&#?\w+;)/

/** What grows a text of `length` characters by 40 percent; `spaced` text grows by short words, so it can still wrap. */
function padding(length: number, spaced: boolean): string {
  const extra = Math.ceil(length * 0.4)
  if (!spaced) return '~'.repeat(extra)
  // Each word is a space and up to five tildes; one character left over is covered by the brackets.
  const rest = extra % 6
  return ' ~~~~~'.repeat(Math.floor(extra / 6)) + (rest > 1 ? ` ${'~'.repeat(rest - 1)}` : '')
}

/** One string, 40 percent longer. */
export function pseudoText(text: string): string {
  const [, lead = '', core = '', tail = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? []
  if (!LETTER.test(core)) return text
  const accented = pseudo(core, 0).slice(1, -1)
  return `${lead}[${accented}${padding(core.length, core.includes(' '))}]${tail}`
}

/** Lingui's elements: their text is a message's source. */
const CATALOGUE: ReadonlySet<string> = new Set(['Trans', 'Plural', 'Select', 'SelectOrdinal'])

/** The end of the brace block that opens at `from`. */
function closing(text: string, from: number): number {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) return i
  }
  return text.length - 1
}

const BRANCHING = /^\{\s*[\w$]+\s*,\s*(?:plural|select|selectordinal)\s*,/
/** What a message holds beside its words: a placeholder, a plural block, a tag, a plural's `#`. */
const accentWords = (text: string): string => {
  let out = ''
  let plain = ''
  const flush = (): void => {
    out += plain.replace(/\p{L}+/gu, (word) => pseudo(word, 0).slice(1, -1))
    plain = ''
  }
  for (let i = 0; i < text.length; i++) {
    const tag = text[i] === '<' ? /^<\/?\d+\/?>/.exec(text.slice(i))?.[0] : undefined
    if (tag !== undefined) {
      flush()
      out += tag
      i += tag.length - 1
    } else if (text[i] === '{') {
      flush()
      const end = closing(text, i)
      const block = text.slice(i, end + 1)
      out += BRANCHING.test(block) ? accentArms(block) : block
      i = end
    } else plain += text[i]
  }
  flush()
  return out
}

/** A plural or select block with the words of each arm accented. */
function accentArms(block: string): string {
  const head = BRANCHING.exec(block)?.[0] ?? ''
  let out = head
  for (let i = head.length; i < block.length - 1; i++) {
    if (block[i] !== '{') out += block[i]
    else {
      const end = closing(block, i)
      out += `{${accentWords(block.slice(i + 1, end))}}`
      i = end
    }
  }
  return `${out}}`
}

/** One catalogue message, accented and 40 percent longer, its placeholders and tags kept. */
export function pseudoMessage(message: string): string {
  const words = message.replace(/\{[^{}]*\}|<[^>]*>/g, '')
  if (!LETTER.test(words) && !BRANCHING.test(message)) return message
  return `[${accentWords(message)}${padding(words.length, message.includes(' '))}]`
}

type Edit = { start: number; end: number; text: string }

/** The module `code` with every string a reader sees pseudo-localised. */
export function pseudoSource(code: string, path: string): string {
  const source = ts.createSourceFile(
    path,
    code,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const edits: Edit[] = []
  const done = new Set<number>()
  const replace = (node: ts.Node, text: string): void => {
    const start = node.getStart(source)
    if (done.has(start)) return
    done.add(start)
    edits.push({ start, end: node.getEnd(), text })
  }
  /** The strings an expression can print, through a condition, a fallback, a concatenation and a list. */
  const strings = (node: ts.Expression, key?: string): void => {
    // Under a label key, a machine value stays as written (`search: { error: ['timeout'] }`), judged at
    // the string or template piece, whatever shape holds it.
    const isText = (text: string): boolean =>
      LETTER.test(text) && (key === undefined || isLabelField(key, text))
    const again = (part: ts.Expression): void => strings(part, key)
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (isText(node.text)) replace(node, JSON.stringify(pseudoText(node.text)))
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head, ...node.templateSpans.map((span) => span.literal)]
      for (const part of parts) {
        if (!isText(part.text)) continue
        // The raw text between the delimiters keeps its escapes; only its letters change.
        const raw = part.getText(source)
        const open = raw.startsWith('}') || raw.startsWith('`') ? 1 : 0
        const close = raw.endsWith('${') ? 2 : 1
        const inner = raw.slice(open, raw.length - close)
        if (!inner.includes('\\')) {
          replace(part, raw.slice(0, open) + pseudoText(inner) + raw.slice(raw.length - close))
        }
      }
    } else if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) again(element)
    } else if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) {
      // A lazy label's returned text.
      again(node.body)
    } else if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node)
    ) {
      again(node.expression)
    } else if (ts.isConditionalExpression(node)) {
      again(node.whenTrue)
      again(node.whenFalse)
    } else if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind
      if (
        op === ts.SyntaxKind.PlusToken ||
        op === ts.SyntaxKind.BarBarToken ||
        op === ts.SyntaxKind.QuestionQuestionToken
      ) {
        again(node.left)
        again(node.right)
      } else if (op === ts.SyntaxKind.AmpersandAmpersandToken) again(node.right)
    }
  }
  const visit = (node: ts.Node): void => {
    if (ts.isJsxElement(node) && CATALOGUE.has(node.openingElement.tagName.getText(source))) return
    if (ts.isJsxText(node)) {
      const raw = node.getText(source)
      const full = code.slice(node.pos, node.end)
      if (LETTER.test(full)) {
        const next = full
          .split(ENTITY)
          .map((piece) =>
            ENTITY.test(piece) ? piece : piece.split('\n').map(pseudoText).join('\n'),
          )
          .join('')
        if (raw !== '') edits.push({ start: node.pos, end: node.end, text: next })
      }
    } else if (ts.isJsxAttribute(node) && isTextName(node.name.getText(source))) {
      const value = node.initializer
      if (value && ts.isStringLiteral(value)) {
        if (LETTER.test(value.text)) replace(value, `{${JSON.stringify(pseudoText(value.text))}}`)
      } else if (value && ts.isJsxExpression(value) && value.expression) strings(value.expression)
    } else if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
    ) {
      strings(node.expression)
    } else if (ts.isPropertyAssignment(node)) {
      const name = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : ''
      const value = ts.isStringLiteral(node.initializer) ? node.initializer.text : undefined
      if (isLabelField(name, value)) strings(node.initializer, name)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  let out = code
  for (const edit of edits.toSorted((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
  }
  return out
}
