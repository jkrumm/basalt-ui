/**
 * `basalt/label-literal`: in an app that declares more than one language (`locales` in the
 * manifest), no text a reader sees is a literal. oxlint's `react/jsx-no-literals`, which the preset
 * runs beside it, covers JSX text, a child in braces holding one string or template, and a plain
 * string on the props of {@link RESTRICTED_PROPS}; this rule covers what that one cannot see. Three
 * forms, all off in test files:
 *
 * - `text-prop`: a text prop given a string in braces, a template, or a condition, fallback or
 *   concatenation that holds one (`title={busy ? 'Saving' : 'Save'}`); and a plain string on a prop
 *   named like one (`confirmLabel="Delete"`) that oxlint's list does not name.
 * - `jsx-child`: a child in braces whose text is in a condition, a fallback or a concatenation.
 * - `declaration`: a literal in a label field of a basalt declaration: the argument of
 *   `defineNav`, `defineCommands`, any other `define*` or app factory imported from basalt-ui, a
 *   `col()` column, `.labels({ … })`, `notify`, a route's `staticData`, and an object or list
 *   written into a JSX prop (`footer={[{ label: 'Average' }]}`). Constants of the same file are
 *   followed. A module-level constant is read whether or not a declaration reaches it: a literal
 *   under `label`, `title`, `description` or `cause` in its object literal is text read once,
 *   in the default language (`const HOME = { id: 'home', label: 'Start page' }`).
 *
 * Text is a string that holds a letter, so a dash or a separator passes, as does what a catalogue
 * produces: a tagged template (`t\`Revenue\``), a call (`i18n._(…)`) and anything inside `<Trans>`.
 * A `site` root has no catalogue: the preset turns both halves off in the `.ts` modules its manifest
 * names under `wordModules`.
 * A module named `untranslated` or `words` (a block's default words, which a consumer passes
 * `words` over) is not read for module constants.
 * Known limits: a label built in a function the declaration calls, a constant imported from another
 * file, a literal under a key other than `label`, `title`, `description` or `cause` in a plain object no
 * basalt declaration or JSX prop reaches, and one lowercase word under
 * `error`, `info`, `period` or `total`, which reads as a machine value (`{ info: 'blue' }`).
 */
import type { Node, Visitor } from '../../factory'
import { isTestFile } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { child, children, isNode, nameOf, stringOf, templateQuasis, unwrapped } from '../../ast'

/**
 * The props that print or announce their string: what the preset hands `react/jsx-no-literals` as
 * `restrictedAttributes`.
 */
export const RESTRICTED_PROPS: readonly string[] = [
  'actionLabel',
  'alt',
  'answer',
  'aria-description',
  'aria-label',
  'aria-placeholder',
  'aria-roledescription',
  'aria-valuetext',
  'ariaLabel',
  'backLabel',
  'badge',
  'caption',
  'cause',
  'closeLabel',
  'confirmText',
  'copiedLabel',
  'copyLabel',
  'description',
  'detail',
  'empty',
  'emptyText',
  'emptyTitle',
  'error',
  'errorText',
  'footer',
  'header',
  'headerSub',
  'heading',
  'help',
  'hint',
  'info',
  'label',
  'lead',
  'message',
  'meta',
  'noLabel',
  'note',
  'noun',
  'placeholder',
  'preview',
  'question',
  'readoutText',
  'removeLabel',
  'rowsLabel',
  'sentence',
  'srText',
  'sub',
  'subject',
  'submitLabel',
  'subtitle',
  'summary',
  'text',
  'title',
  'tooltip',
  'valueDetail',
  'valueLabel',
  'valueTooltip',
  'verdict',
  'xTitle',
  'yesLabel',
]

/** Text that is punctuation or a unit sign alone: what `react/jsx-no-literals` lets through. */
export const ALLOWED_STRINGS: readonly string[] = [
  '',
  '—',
  '–',
  '-',
  '−',
  '·',
  '•',
  '/',
  '|',
  ':',
  '(',
  ')',
  ',',
  '.',
  '%',
  '+',
  '×',
  '→',
  '←',
  '↑',
  '↓',
  '…',
  '#',
  '?',
  '!',
  '*',
  '$',
  '€',
  '£',
  '°',
  '&nbsp;',
  '&middot;',
  '&mdash;',
  '&ndash;',
  '&times;',
  '&rarr;',
  '&larr;',
  '&hellip;',
]

/**
 * Object keys that hold text. `badge` is a count or a tone object, and `footer` names a column's
 * aggregate (`footer: 'sum'`) or holds facts, whose own labels are read. `body`, `group`,
 * `keywords`, `period`, `short` and `total` are text as a key only: as a JSX prop they are not.
 */
const LABEL_NAMES: ReadonlySet<string> = new Set([
  ...RESTRICTED_PROPS.filter((name) => name !== 'badge' && name !== 'footer'),
  'body',
  'group',
  'keywords',
  'period',
  'short',
  'total',
])
const LABEL_SUFFIX = /[a-z](?:Label|Title|Placeholder|Message|Description)$/
/** Values a label-named key takes as a switch, not as text: an event list's `group`. */
const SWITCHES: Readonly<Record<string, readonly string[]>> = { group: ['day', 'period'] }
/** Keys that also carry a machine value, which is one lowercase token: `period: '7d'`. */
const TOKEN_KEYS: ReadonlySet<string> = new Set(['error', 'info', 'period', 'total'])
const TOKEN = /^[a-z0-9_.:-]+$/
export const isLabelField = (key: string, value?: string): boolean =>
  (LABEL_NAMES.has(key) || LABEL_SUFFIX.test(key)) &&
  !SWITCHES[key]?.includes(value ?? '') &&
  !(TOKEN_KEYS.has(key) && value !== undefined && TOKEN.test(value))
const isTextProp = (name: string): boolean =>
  RESTRICTED_PROPS.includes(name) || LABEL_SUFFIX.test(name)

const LETTER = /\p{L}/u
/** A message catalogue's own elements: their text is the source of a message. */
const CATALOGUE_ELEMENTS: ReadonlySet<string> = new Set([
  'Trans',
  'Plural',
  'Select',
  'SelectOrdinal',
])

/**
 * The first node of `node`'s value that spells text, or undefined. Every shape ends at a string or a
 * template piece, and `isText` judges it there: a key's machine value passes wherever it sits.
 */
function literalText(
  node: Node | undefined,
  isText: (text: string) => boolean = () => true,
): Node | undefined {
  const at = unwrapped(node)
  if (!at) return undefined
  const spells = (text: string): boolean => LETTER.test(text) && isText(text)
  const find = (part: Node | undefined): Node | undefined => literalText(part, isText)
  switch (at.type) {
    case 'Literal': {
      const text = stringOf(at)
      return text !== undefined && spells(text) ? at : undefined
    }
    case 'TemplateLiteral':
      return (
        (templateQuasis(at).some(spells) ? at : undefined) ??
        children(at, 'expressions').map(find).find(Boolean)
      )
    case 'ConditionalExpression':
      return find(child(at, 'consequent')) ?? find(child(at, 'alternate'))
    case 'LogicalExpression':
      return (
        (at['operator'] === '&&' ? undefined : find(child(at, 'left'))) ?? find(child(at, 'right'))
      )
    case 'BinaryExpression':
      return at['operator'] === '+'
        ? (find(child(at, 'left')) ?? find(child(at, 'right')))
        : undefined
    case 'ArrayExpression':
      return children(at, 'elements').map(find).find(Boolean)
    default:
      return undefined
  }
}

const quoted = (node: Node): string => {
  const text = stringOf(node) ?? templateQuasis(node).join('…')
  return text.length > 40 ? `${text.slice(0, 39)}…` : text
}

const jsxName = (node: Node | undefined): string => {
  if (node?.type === 'JSXMemberExpression') return jsxName(child(node, 'property'))
  if (node?.type === 'JSXNamespacedName') return ''
  return nameOf(node) ?? ''
}

/** Whether `node` sits inside a catalogue element, whose text is a message's source. */
function inCatalogue(node: Node): boolean {
  let at = node['parent']
  while (isNode(at)) {
    if (
      at.type === 'JSXElement' &&
      CATALOGUE_ELEMENTS.has(jsxName(child(child(at, 'openingElement'), 'name')))
    ) {
      return true
    }
    at = at['parent']
  }
  return false
}

const FIX =
  'The app declares more than one language (manifest locales): take the text from its message catalogue, for example title={t`Revenue`} or <Trans>Revenue</Trans>'
const NEXT =
  'Text no reader translates (a brand, a unit, a code sample) is a constant imported from one untranslated module, or a waiver that says why. A site root that keeps its words in a module per language names those .ts modules in manifest wordModules, then runs basalt-ui sync'

export const textProp: AstForm = {
  id: 'text-prop',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    return {
      JSXAttribute(node) {
        const name = jsxName(child(node, 'name'))
        if (!isTextProp(name) || inCatalogue(node)) return
        const value = child(node, 'value')
        // A plain string on a listed prop is oxlint's report.
        if (value?.type !== 'JSXExpressionContainer') {
          if (RESTRICTED_PROPS.includes(name)) return
        }
        const found = literalText(
          value?.type === 'JSXExpressionContainer' ? child(value, 'expression') : value,
        )
        if (found) report(found, `${name}="${quoted(found)}"`)
      },
    }
  },
  fix: FIX,
  next: NEXT,
  fixture: 'label-literal/text-prop.tsx',
}

/** The child shapes oxlint's rule does not read. */
const COMPOUND: ReadonlySet<string> = new Set([
  'ConditionalExpression',
  'LogicalExpression',
  'BinaryExpression',
])

export const jsxChild: AstForm = {
  id: 'jsx-child',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    return {
      JSXExpressionContainer(node) {
        const parent = node['parent']
        if (!isNode(parent) || (parent.type !== 'JSXElement' && parent.type !== 'JSXFragment')) {
          return
        }
        const expression = unwrapped(child(node, 'expression'))
        if (!expression || !COMPOUND.has(expression.type) || inCatalogue(node)) return
        const found = literalText(expression)
        if (found) report(found, `{… "${quoted(found)}"}`)
      },
    }
  },
  fix: FIX,
  next: NEXT,
  fixture: 'label-literal/jsx-child.tsx',
}

/** Declarations known by name, however they are imported: an app often re-exports its factory. */
const DECLARERS: ReadonlySet<string> = new Set([
  'defineNav',
  'defineCommands',
  'defineControls',
  'defineControlKind',
  'defineOverlays',
])
const BASALT_FACTORIES = /^(?:define[A-Z]|createAppForm$|useDataTable$|notify$|externalField$)/

/** The calls catalogue libraries produce text with, by name or method: `t`, `i18n._`, `formatMessage`. */
const CATALOGUE_CALLS =
  /^(?:t|_|msg|plural|select|selectOrdinal|defineMessages?|formatMessage|translate|gettext|ngettext)$/

const isCatalogueCall = (call: Node): boolean => {
  const callee = child(call, 'callee')
  const name =
    callee?.type === 'MemberExpression' ? nameOf(child(callee, 'property')) : nameOf(callee)
  return CATALOGUE_CALLS.test(name ?? '')
}

/** The keys whose literal in a module-level object is reported on its own: text, not a machine value. */
const MODULE_KEYS: ReadonlySet<string> = new Set(['label', 'title', 'description', 'cause'])

/** The modules that hold text a reader sees as written, or its default words: `untranslated.ts`, a block's `words.ts`. */
const WORD_MODULE = /(?:^|\/)(?:untranslated|words)\.[cm]?[jt]sx?$/

const filenameOf = (context: object): string => {
  const host = context as { physicalFilename?: string; filename?: string }
  return (host.physicalFilename ?? host.filename ?? '').replaceAll('\\', '/')
}

/** A model block's `description` is its tool's, read by the model, and `sample` is test data. */
const BLOCK_UNREAD: ReadonlySet<string> = new Set(['description', 'sample'])

const isFunction = (node: Node): boolean =>
  node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression'

/** The values a function hands back: its expression body, or its top-level `return`s. */
const returned = (fn: Node): (Node | undefined)[] => {
  const body = child(fn, 'body')
  if (body?.type !== 'BlockStatement') return [body]
  return children(body, 'body')
    .filter((statement) => statement.type === 'ReturnStatement')
    .map((statement) => child(statement, 'argument'))
}

export const declaration: AstForm = {
  id: 'declaration',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    const imported = new Set<string>()
    const columnBuilders = new Set<string>()
    /** Name to every initialiser declared under it: two scopes share a name, and none is missed. */
    const consts = new Map<string, Node[]>()
    const roots: Node[] = []
    const calls: Node[] = []

    const seen = new Set<Node>()
    const reported = new Set<Node>()
    const flag = (found: Node, what: string): void => {
      if (reported.has(found)) return
      reported.add(found)
      report(found, `${what}: "${quoted(found)}"`)
    }
    const follow = (node: Node | undefined, visit: (init: Node) => void): boolean => {
      const inits = consts.get(nameOf(node) ?? '')
      for (const init of inits ?? []) visit(init)
      return inits !== undefined
    }
    /** Every value of a `labels` map or tuple is a label. */
    const labelMap = (node: Node | undefined, depth: number): void => {
      const at = unwrapped(node)
      if (!at || depth > 6) return
      if (at.type === 'ObjectExpression') {
        for (const property of children(at, 'properties')) {
          labelMap(
            child(property, property.type === 'SpreadElement' ? 'argument' : 'value'),
            depth + 1,
          )
        }
      } else if (at.type === 'ArrayExpression') {
        for (const element of children(at, 'elements')) labelMap(element, depth + 1)
      } else if (at.type === 'Identifier') {
        follow(at, (init) => labelMap(init, depth + 1))
      } else {
        const found = literalText(at)
        if (found) flag(found, 'labels')
      }
    }
    /** The key and name pairs being followed: `const a = b; const b = a` ends where it closes. */
    const following = new Set<string>()
    const label = (key: string, node: Node | undefined, depth: number): void => {
      const at = unwrapped(node)
      if (!at) return
      if (at.type === 'ArrayExpression' && depth <= 6) {
        for (const element of children(at, 'elements')) label(key, element, depth + 1)
        return
      }
      const found = literalText(at, (text) => isLabelField(key, text))
      if (found) return flag(found, key)
      if (at.type === 'Identifier') {
        const alias = `${key}:${nameOf(at)}`
        if (following.has(alias)) return
        following.add(alias)
        follow(at, (init) => label(key, init, depth + 1))
        following.delete(alias)
        return
      }
      // A lazy label (`LazyLabel`) is its returned value: `label: () => 'Runs'` is as literal.
      if (isFunction(at) && depth <= 6) {
        for (const value of returned(at)) label(key, value, depth + 1)
        return
      }
      walk(at, depth + 1)
    }
    /** A module-level constant's object and array literals, down to the text under a module key. */
    const moduleScan = (node: Node | undefined, depth: number): void => {
      const at = unwrapped(node)
      if (!at || depth > 12) return
      if (at.type === 'ArrayExpression') {
        for (const element of children(at, 'elements')) moduleScan(element, depth + 1)
        return
      }
      if (at.type !== 'ObjectExpression') return
      for (const property of children(at, 'properties')) {
        if (property.type === 'SpreadElement') continue
        const keyNode = child(property, 'key')
        const key =
          property['computed'] === true ? undefined : (nameOf(keyNode) ?? stringOf(keyNode))
        const value = child(property, 'value')
        if (key !== undefined && MODULE_KEYS.has(key)) label(key, value, depth + 1)
        else moduleScan(value, depth + 1)
      }
    }
    /** `unread` names keys of the declaration's own object, wherever that object is written. */
    const walk = (node: Node | undefined, depth: number, unread?: ReadonlySet<string>): void => {
      const at = unwrapped(node)
      if (!at || depth > 24 || seen.has(at)) return
      switch (at.type) {
        case 'ObjectExpression':
          seen.add(at)
          for (const property of children(at, 'properties')) {
            if (property.type === 'SpreadElement') {
              walk(child(property, 'argument'), depth + 1, unread)
              continue
            }
            const keyNode = child(property, 'key')
            const key =
              property['computed'] === true ? undefined : (nameOf(keyNode) ?? stringOf(keyNode))
            if (key !== undefined && unread?.has(key)) continue
            const value = child(property, 'value')
            if (key === 'labels') labelMap(value, depth + 1)
            else if (key !== undefined && isLabelField(key, stringOf(value))) {
              label(key, value, depth + 1)
            } else walk(value, depth + 1)
          }
          return
        case 'ArrayExpression':
          for (const element of children(at, 'elements')) walk(element, depth + 1)
          return
        case 'SpreadElement':
          return walk(child(at, 'argument'), depth + 1)
        case 'ConditionalExpression':
          walk(child(at, 'consequent'), depth + 1)
          return walk(child(at, 'alternate'), depth + 1)
        case 'LogicalExpression':
          walk(child(at, 'left'), depth + 1)
          return walk(child(at, 'right'), depth + 1)
        case 'CallExpression': {
          // A catalogue call's arguments are the message's source: `t({ message: 'Main' })`.
          if (isCatalogueCall(at)) return
          for (const argument of children(at, 'arguments')) walk(argument, depth + 1)
          const callee = child(at, 'callee')
          if (callee?.type === 'MemberExpression') walk(child(callee, 'object'), depth + 1)
          return
        }
        case 'ArrowFunctionExpression':
        case 'FunctionExpression':
          for (const value of returned(at)) walk(value, depth + 1)
          return
        case 'Identifier':
          follow(at, (init) => walk(init, depth + 1, unread))
          return
        default:
      }
    }
    const isColumnBinding = (node: Node | undefined): boolean => {
      const call = unwrapped(node)
      return (
        call?.type === 'CallExpression' &&
        nameOf(child(call, 'callee')) === 'col' &&
        imported.has('col')
      )
    }
    /** What one call declares, once every binding of the file is known. */
    const inspect = (call: Node): void => {
      const callee = child(call, 'callee')
      const args = children(call, 'arguments')
      const direct = nameOf(callee)
      if (direct !== undefined) {
        if (direct === 'defineBlock' && imported.has(direct)) {
          for (const argument of args) walk(argument, 0, BLOCK_UNREAD)
          return
        }
        if (DECLARERS.has(direct) || (imported.has(direct) && BASALT_FACTORIES.test(direct))) {
          // `notify(kind, payload)`: the payload's fields are read, the kind is a key.
          for (const argument of args) walk(argument, 0)
        }
        if (direct === 'createFileRoute' || direct === 'createRoute')
          for (const a of args) walk(a, 0)
        return
      }
      if (callee?.type !== 'MemberExpression') {
        // `createFileRoute('/x')({ staticData })`
        if (
          callee?.type === 'CallExpression' &&
          /^createFileRoute|^createRootRoute/.test(nameOf(child(callee, 'callee')) ?? '')
        ) {
          for (const argument of args) {
            for (const property of children(unwrapped(argument) ?? argument, 'properties')) {
              const key = child(property, 'key')
              if (nameOf(key) === 'staticData') walk(child(property, 'value'), 0)
            }
          }
        }
        return
      }
      const object = unwrapped(child(callee, 'object'))
      const method = nameOf(child(callee, 'property'))
      if (method === 'labels') return labelMap(args[0], 0)
      if (columnBuilders.has(nameOf(object) ?? '') || isColumnBinding(object)) {
        for (const argument of args) walk(argument, 0)
      }
    }
    return {
      ImportDeclaration(node) {
        if (!/^basalt-ui(?:\/|$)/.test(stringOf(child(node, 'source')) ?? '')) return
        for (const specifier of children(node, 'specifiers')) {
          const local = nameOf(child(specifier, 'local'))
          if (local !== undefined) imported.add(local)
        }
      },
      VariableDeclarator(node) {
        const name = nameOf(child(node, 'id'))
        const init = unwrapped(child(node, 'init'))
        if (name === undefined || !init) return
        const known = consts.get(name)
        if (known) known.push(init)
        else consts.set(name, [init])
        if (isColumnBinding(init)) columnBuilders.add(name)
      },
      CallExpression(node) {
        calls.push(node)
      },
      JSXAttribute(node) {
        const value = child(node, 'value')
        if (value?.type !== 'JSXExpressionContainer') return
        const expression = unwrapped(child(value, 'expression'))
        if (!expression) return
        if (jsxName(child(node, 'name')) === 'labels') {
          roots.push({ type: 'Labels', value: expression })
          return
        }
        if (
          expression.type === 'ObjectExpression' ||
          expression.type === 'ArrayExpression' ||
          expression.type === 'Identifier' ||
          expression.type === 'ConditionalExpression'
        ) {
          roots.push(expression)
        }
      },
      'Program:exit'(program: Node) {
        for (const call of calls) inspect(call)
        for (const root of roots) {
          if (root.type === 'Labels') labelMap(root['value'] as Node, 0)
          else walk(root, 0)
        }
        // A model block's spec is read by the model, not a reader: its constant stays as written.
        const blockSpecs = new Set(
          calls
            .filter((call) => nameOf(child(call, 'callee')) === 'defineBlock')
            .flatMap((call) => children(call, 'arguments').map((a) => nameOf(a) ?? '')),
        )
        const inWordModule = WORD_MODULE.test(filenameOf(context))
        for (const statement of inWordModule ? [] : children(program, 'body')) {
          const declared =
            statement.type === 'ExportNamedDeclaration'
              ? child(statement, 'declaration')
              : statement
          if (declared?.type !== 'VariableDeclaration') continue
          for (const declarator of children(declared, 'declarations')) {
            if (blockSpecs.has(nameOf(child(declarator, 'id')) ?? '')) continue
            moduleScan(child(declarator, 'init'), 0)
          }
        }
      },
    }
  },
  fix: FIX,
  next: NEXT,
  fixture: 'label-literal/declaration.tsx',
}

export const labelLiteralRules = defineRules({
  'label-literal': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'site'],
    needs: 'locales',
    zonesOff: ['ejected', 'seed', 'vendored'],
    defect:
      'a translatable app is lost one literal at a time: three apps hold about 4,000 literal labels because nothing stops the next one',
    forms: [textProp, jsxChild, declaration],
  },
})
