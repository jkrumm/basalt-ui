/**
 * `basalt/emoji-chrome`: an emoji or pictographic glyph as the words of chrome, a button, a heading,
 * a nav item or a tab. Prose keeps its glyphs: a paragraph, a cell or a message is never read.
 *
 * Two forms. `content` reads the JSX inside a chrome element, nested inline elements included.
 * `label` reads a component's `title` and the `label`/`title` of the data a nav, tab or action list
 * is declared from. Arrows, `×` and `©`/`®`/`™` are typography, not pictographs, and pass; a
 * triangle or caret (`▾`, `▶`) is an icon drawn as text and reports.
 *
 * Known limits: a glyph held in an imported or function-local binding, returned by a helper or set
 * from data is not read; neither is a label list declared in another file, nor a list an app's own
 * component takes under another name than `actions`, `action`, `tabs` or `links`.
 */
import { isTestFile, topLevelConsts } from '../../factory'
import type { Node, Visitor } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { child, children, isNode, nameOf, unwrapped } from '../../ast'

/** The arrow ranges, in and outside the pictograph blocks, and the three legal marks. */
const TYPOGRAPHY =
  '©®™\\u2190-\\u21FF\\u2794\\u2798-\\u27AF\\u27B1-\\u27BE\\u2900-\\u297F\\u2B00-\\u2B11\\u2B30-\\u2B4F\\u2B60-\\u2BFF'
const PICTOGRAPH = new RegExp(
  `(?![${TYPOGRAPHY}])[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3\\u25A0-\\u25FF\\u2600-\\u27BF\\u2B00-\\u2BFF]`,
  'u',
)

/** Elements whose words are chrome. */
const CHROME_ELEMENT =
  /^(?:h[1-6]|button|nav|[A-Za-z]*Button|[A-Za-z]*Title|Heading|TabsTrigger|SiteTab|SegmentedItem)$/
/** Props that hold a list of nav items, tabs or actions on any component. */
const LIST_PROPS: ReadonlySet<string> = new Set(['actions', 'action', 'tabs', 'links'])
/**
 * Every basalt part that draws its buttons, tabs or nav items from a prop of another name. The name
 * alone is not enough: on any other component `options`, `groups` or `entries` are data.
 */
const PART_LISTS: Readonly<Record<string, string>> = {
  Segmented: 'options',
  ViewTabs: 'options',
  QuickPicks: 'options',
  InnerNav: 'groups',
  SiteNav: 'groups',
  SiteFooter: 'groups',
  SiteToc: 'entries',
  TocList: 'entries',
  Toc: 'items',
  ArticleLayout: 'tocItems',
  Stepper: 'steps',
  WizardDialog: 'steps',
}
const LABEL_KEYS: ReadonlySet<string> = new Set(['label', 'title'])

const tagOf = (opening: Node | undefined): string | undefined => {
  const name = child(opening, 'name')
  if (name?.type === 'JSXMemberExpression') return nameOf(child(name, 'property'))
  return nameOf(name)
}

type Found = (node: Node, glyph: string) => void

/** Reads the strings an expression or JSX child can render; calls and data stay opaque. */
function readWords(value: Node | undefined, consts: ReadonlyMap<string, Node>, found: Found): void {
  const node = unwrapped(value)
  if (node === undefined) return
  const test = (at: Node, text: unknown): void => {
    if (typeof text !== 'string') return
    const glyph = PICTOGRAPH.exec(text)?.[0]
    if (glyph !== undefined) found(at, glyph)
  }
  const read = (next: Node | undefined): void => readWords(next, consts, found)
  switch (node.type) {
    case 'JSXText':
    case 'Literal':
      return test(node, node['value'])
    case 'TemplateLiteral':
      for (const quasi of children(node, 'quasis')) {
        test(quasi, (quasi['value'] as { cooked?: string | null }).cooked)
      }
      for (const expression of children(node, 'expressions')) read(expression)
      return
    case 'TaggedTemplateExpression':
      return read(child(node, 'quasi'))
    case 'JSXExpressionContainer':
      return read(child(node, 'expression'))
    case 'ConditionalExpression':
      read(child(node, 'consequent'))
      return read(child(node, 'alternate'))
    case 'LogicalExpression':
      if (node['operator'] !== '&&') read(child(node, 'left'))
      return read(child(node, 'right'))
    case 'JSXElement':
    case 'JSXFragment':
      for (const inner of children(node, 'children')) read(inner)
      return
    case 'Identifier': {
      const init = consts.get(node['name'] as string)
      if (init?.type === 'Literal' || init?.type === 'TemplateLiteral') read(init)
      return
    }
    default:
      return
  }
}

/** Reports each string once, however many chrome elements enclose it. */
function reader(
  report: (node: Node, subject: string) => void,
): (value: Node | undefined, consts: ReadonlyMap<string, Node>, where: string) => void {
  const seen = new WeakSet<Node>()
  return (value, consts, where) =>
    readWords(value, consts, (node, glyph) => {
      if (seen.has(node)) return
      seen.add(node)
      report(node, `${where} ${glyph}`)
    })
}

const FIX =
  'Keep the words and draw the icon with the icon prop, a lucide-react component; drop a glyph that only decorates'
const NEXT = 'A reasoned per-line waiver where the glyph is the data, a rating or a flag'

const content: AstForm = {
  id: 'content',
  fix: FIX,
  next: NEXT,
  fixture: 'emoji-chrome/content.tsx',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    const read = reader(report)
    let consts: ReadonlyMap<string, Node> = new Map()
    return {
      Program(node) {
        consts = topLevelConsts(node)
      },
      JSXElement(node) {
        const tag = tagOf(child(node, 'openingElement'))
        if (tag !== undefined && CHROME_ELEMENT.test(tag)) read(node, consts, `<${tag}>`)
      },
    }
  },
}

/** Every `label` and `title` string under a nav, tab or action list. */
function readList(
  node: Node | undefined,
  consts: ReadonlyMap<string, Node>,
  read: (value: Node, where: string) => void,
  visited = new Set<Node>(),
): void {
  if (node === undefined || visited.has(node)) return
  visited.add(node)
  if (node.type === 'Identifier') {
    return readList(consts.get(node['name'] as string), consts, read, visited)
  }
  if (node.type === 'Property') {
    const key = child(node, 'key')
    const name = nameOf(key) ?? (key?.['value'] as string | undefined)
    const value = child(node, 'value')
    if (value !== undefined && name !== undefined && LABEL_KEYS.has(name)) read(value, `${name}:`)
  }
  // A written-out property name is not a reference to the const of that name.
  const name = node.type === 'Property' ? 'key' : 'property'
  const skipped = node['computed'] === true ? undefined : name
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent' || key === skipped || typeof value !== 'object' || value === null) continue
    for (const entry of Array.isArray(value) ? value : [value]) {
      // A handler or a renderer inside a list builds no label of it.
      if (!isNode(entry) || entry.type === 'ArrowFunctionExpression') continue
      readList(entry, consts, read, visited)
    }
  }
}

const label: AstForm = {
  id: 'label',
  fix: FIX,
  next: NEXT,
  fixture: 'emoji-chrome/label.tsx',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    const read = reader(report)
    let consts: ReadonlyMap<string, Node> = new Map()
    const list = (node: Node | undefined): void =>
      readList(node, consts, (value, where) => read(value, consts, where))
    return {
      Program(node) {
        consts = topLevelConsts(node)
      },
      JSXOpeningElement(node) {
        const tag = tagOf(node)
        // An intrinsic `title` is a tooltip; a component's is its heading.
        if (tag === undefined || !/^[A-Z]/.test(tag)) return
        for (const attr of children(node, 'attributes')) {
          if (attr.type !== 'JSXAttribute') continue
          const name = nameOf(child(attr, 'name')) ?? ''
          const value = child(attr, 'value')
          if (name === 'title') read(value, consts, `${name}:`)
          if (name === 'label' && CHROME_ELEMENT.test(tag)) read(value, consts, `${name}:`)
          if (LIST_PROPS.has(name) || PART_LISTS[tag] === name) list(child(value, 'expression'))
          // A `SiteTabs` tab is its own label, a bare string.
          if (tag === 'SiteTabs' && name === 'tabs') {
            const array = unwrapped(child(value, 'expression'))
            const items = array?.type === 'Identifier' ? consts.get(array['name'] as string) : array
            for (const item of items ? children(items, 'elements') : []) read(item, consts, 'tab')
          }
        }
      },
      CallExpression(node) {
        if (nameOf(child(node, 'callee')) !== 'defineNav') return
        for (const argument of children(node, 'arguments')) list(argument)
      },
    }
  },
}

export const emojiChromeRules = defineRules({
  'emoji-chrome': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'repo', 'site'],
    zonesOff: ['vendored'],
    grace: true,
    defect:
      'consumer audit 2026-12-04: emoji stand in for icons in generated chrome; the design reviewer saw them only after a shot round',
    forms: [content, label],
  },
})
