/**
 * `basalt/inert-control`: a control that looks live and does nothing.
 *
 * - `placeholder-href`: `href` of `""`, `"#"` or `javascript:void(0)` on a component, and `"#"` or
 *   `javascript:` as the `href` of an object (a link list). An intrinsic `<a>` and `<area>` are
 *   `jsx-a11y/anchor-is-valid`'s, which every preset already runs; a `<button>` with no handler
 *   is not read. An empty `href` in an object passes: it is a form's blank value.
 * - `empty-handler`: `onClick` or `onSelect`, as a prop or an object field, that is a function with
 *   no effect, written in place or as a same-file const. A `createContext` default is not read.
 *
 * Known limits: a no-op imported from another file or built by a helper is not read, and a context
 * default declared in a const apart from its `createContext` call reports.
 */
import { isTestFile, topLevelConsts } from '../../factory'
import type { Node, Visitor } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { child, children, nameOf } from '../../ast'

const HANDLERS: ReadonlySet<string> = new Set(['onClick', 'onSelect'])
/** jsx-a11y reads these. */
const ANCHORS: ReadonlySet<string> = new Set(['a', 'area'])
const SCRIPT_URL = /^javascript:\s*(?:void\s*\(?\s*0\s*\)?)?\s*;?$/i

/** The string of `"x"`, `{'x'}` or a template with no hole. */
function textOf(node: Node | undefined): string | undefined {
  if (node?.type === 'JSXExpressionContainer') return textOf(child(node, 'expression'))
  if (node?.type === 'Literal') {
    return typeof node['value'] === 'string' ? node['value'] : undefined
  }
  if (node?.type !== 'TemplateLiteral' || children(node, 'expressions').length > 0) return undefined
  return children(node, 'quasis')
    .map((quasi) => (quasi['value'] as { raw: string }).raw)
    .join('')
}

const keyOf = (property: Node): string | undefined => {
  if (property['computed'] === true) return undefined
  const key = child(property, 'key')
  return nameOf(key) ?? (typeof key?.['value'] === 'string' ? key['value'] : undefined)
}

const isPlaceholder = (href: string): boolean => href === '#' || SCRIPT_URL.test(href)

const placeholderHref: AstForm = {
  id: 'placeholder-href',
  fix: 'Give the link its real target; a control that acts and goes nowhere is a ui/button with an onClick, and a page not built yet has no link',
  next: 'A reasoned per-line waiver in a demo that has no target',
  fixture: 'inert-control/placeholder-href.tsx',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    return {
      JSXAttribute(node) {
        if (nameOf(child(node, 'name')) !== 'href') return
        const tag = nameOf(child(node['parent'] as Node | undefined, 'name'))
        if (tag !== undefined && ANCHORS.has(tag)) return
        const href = textOf(child(node, 'value'))
        if (href !== undefined && (href === '' || isPlaceholder(href))) {
          report(node, `href="${href}"`)
        }
      },
      Property(node) {
        if ((node['parent'] as Node | undefined)?.type !== 'ObjectExpression') return
        if (keyOf(node) !== 'href') return
        const href = textOf(child(node, 'value'))
        if (href !== undefined && isPlaceholder(href)) report(node, `href: '${href}'`)
      },
    }
  },
}

/** `undefined`, `null` or `void 0`: a value that does nothing. */
const isNothing = (node: Node | undefined): boolean =>
  node === undefined ||
  nameOf(node) === 'undefined' ||
  (node.type === 'Literal' && node['value'] === null) ||
  (node.type === 'UnaryExpression' &&
    node['operator'] === 'void' &&
    child(node, 'argument')?.type === 'Literal')

function isEmptyFunction(node: Node | undefined, consts: ReadonlyMap<string, Node>): boolean {
  switch (node?.type) {
    case 'ArrowFunctionExpression':
    case 'FunctionExpression': {
      const body = child(node, 'body')
      if (body?.type !== 'BlockStatement') return isNothing(body)
      return children(body, 'body').every(
        (statement) =>
          statement.type === 'ReturnStatement' && isNothing(child(statement, 'argument')),
      )
    }
    case 'Identifier': {
      const init = consts.get(node['name'] as string)
      return init?.type !== 'Identifier' && isEmptyFunction(init, consts)
    }
    case 'ConditionalExpression':
      return (
        isEmptyFunction(child(node, 'consequent'), consts) ||
        isEmptyFunction(child(node, 'alternate'), consts)
      )
    case 'JSXExpressionContainer':
      return isEmptyFunction(child(node, 'expression'), consts)
    default:
      return false
  }
}

/** A context's default value stands in for a provider; its no-ops are not controls. */
function inContextDefault(node: Node): boolean {
  for (let at = node['parent'] as Node | undefined; at; at = at['parent'] as Node | undefined) {
    if (at.type !== 'CallExpression') continue
    const callee = child(at, 'callee')
    const name =
      callee?.type === 'MemberExpression' ? nameOf(child(callee, 'property')) : nameOf(callee)
    if (name === 'createContext') return true
  }
  return false
}

const emptyHandler: AstForm = {
  id: 'empty-handler',
  fix: 'Wire the handler to what the control says it does; a control with nothing to do yet is left out, or says so with disabled and a reason',
  next: 'A reasoned per-line waiver in a demo that has nothing to run',
  fixture: 'inert-control/empty-handler.tsx',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    let consts: ReadonlyMap<string, Node> = new Map()
    return {
      Program(node) {
        consts = topLevelConsts(node)
      },
      JSXAttribute(node) {
        const name = nameOf(child(node, 'name'))
        if (name === undefined || !HANDLERS.has(name)) return
        if (isEmptyFunction(child(node, 'value'), consts)) report(node, name)
      },
      Property(node) {
        const name = keyOf(node)
        if (name === undefined || !HANDLERS.has(name)) return
        if ((node['parent'] as Node | undefined)?.type !== 'ObjectExpression') return
        if (isEmptyFunction(child(node, 'value'), consts) && !inContextDefault(node)) {
          report(node, name)
        }
      },
    }
  },
}

export const inertControlRules = defineRules({
  'inert-control': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'repo', 'site'],
    zonesOff: ['vendored'],
    grace: true,
    defect:
      'consumer audit 2026-12-04: generated screens ship href="#" and empty handlers that look finished, and no guard or review round caught them',
    forms: [placeholderHref, emptyHandler],
  },
})
