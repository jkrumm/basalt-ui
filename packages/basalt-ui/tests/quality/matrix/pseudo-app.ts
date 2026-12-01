/**
 * The app's own strings in the pseudo-locale: the three apps hold their copy as literals, not in a
 * catalogue, so the pseudo bundle rewrites them at build time. What the literal-text guards call text
 * is what grows: JSX text, a string in a JSX child, a string on a text prop, and a string in a label
 * field of an object. A value that is a key (`value`, `id`, `key`) is left alone.
 */
import ts from 'typescript'

import { isLabelField, RESTRICTED_PROPS } from '../../../src/lint/rules/structure/label-literal'
import { pseudo } from './pseudo-messages'

const PROPS: ReadonlySet<string> = new Set(RESTRICTED_PROPS)
const LABEL_SUFFIX = /[a-z](?:Label|Title|Placeholder|Message|Description)$/
const isTextName = (name: string): boolean => PROPS.has(name) || LABEL_SUFFIX.test(name)
const LETTER = /\p{L}/u
const ENTITY = /(&#?\w+;)/

/** One string, 40 percent longer; one with spaces grows by short words, so it can still wrap. */
export function pseudoText(text: string): string {
  const [, lead = '', core = '', tail = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? []
  if (!LETTER.test(core)) return text
  const accented = pseudo(core, 0).slice(1, -1)
  const extra = Math.ceil(core.length * 0.4)
  const padding = core.includes(' ')
    ? (' ' + '~'.repeat(5)).repeat(Math.floor(extra / 6)) +
      (extra % 6 > 1 ? ` ${'~'.repeat((extra % 6) - 1)}` : '')
    : '~'.repeat(extra)
  return `${lead}[${accented}${padding}]${tail}`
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
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 't' &&
      node.arguments.length === 1
    ) {
      // The playground's lazy label (`demo/i18n`): its argument is the English source text.
      again(node.arguments[0] as ts.Expression)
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
