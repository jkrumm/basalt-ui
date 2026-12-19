/**
 * `basalt/app-copy`: an app text over the cap of its slot. A slot in an app is a fixed space, so a word
 * limit refuses there (a page's doc and the glossary hold the long text).
 *
 * - `label`: the attribute or key `label`, and `title` on `StatCard`, `StatCell`, `ChartCard`, `DataPanel` and
 *   `BarList` imported from `basalt-ui`: at most 4 words.
 * - `subtitle`: the attribute or key `subtitle` or `caption`: at most 5 words.
 * - `tooltip`: the attribute or key `tooltip`: at most 8 words.
 * - `info`: the attribute or key `info`: at most 25 words.
 *
 * The `label` attribute of a chart imported from `basalt-ui/charts` is not read: there it is the chart's
 * accessible description, required on every chart, and not a slot.
 *
 * A form reads a string literal, a template literal or a `t` or `msg` tagged template; words are the
 * whitespace-separated tokens of the static text and each `${}` counts one. A `title` on a page bar,
 * dialog or any part not named above is a name, not a slot, and is not read.
 *
 * Known limits: a text held in a const, built by a call or chosen by a conditional is not read; a part
 * imported under a namespace (`import * as B`) is not told apart.
 */
import { isTestFile, TEMPLATE_HOLE } from '../../factory'
import type { Node, Visitor } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { child, children, nameOf, stringOf, unwrapped } from './ast'

const TITLE_PARTS: ReadonlySet<string> = new Set([
  'StatCard',
  'StatCell',
  'ChartCard',
  'DataPanel',
  'BarList',
])
const TAGS: ReadonlySet<string> = new Set(['t', 'msg'])

const isBasaltSource = (source: string | undefined): boolean =>
  source === 'basalt-ui' || source?.startsWith('basalt-ui/') === true

/** The static text of a string, template or `t`/`msg` tagged template; anything else is opaque. */
function textOf(node: Node | undefined): string | undefined {
  const value = unwrapped(node)
  if (value?.type === 'TaggedTemplateExpression') {
    return TAGS.has(nameOf(child(value, 'tag')) ?? '') ? textOf(child(value, 'quasi')) : undefined
  }
  if (value?.type === 'TemplateLiteral') {
    return children(value, 'quasis')
      .map((quasi) => (quasi['value'] as { cooked?: string | null }).cooked ?? '')
      .join(TEMPLATE_HOLE)
  }
  return stringOf(value)
}

/** Tokens with a letter, a digit or a template hole: a dash or a middle dot between words is no word. */
const wordCount = (text: string): number =>
  text.split(/\s+/).filter((token) => token.includes(TEMPLATE_HOLE) || /[\p{L}\p{N}]/u.test(token))
    .length

const quoted = (text: string): string => `"${text.length > 60 ? `${text.slice(0, 57)}...` : text}"`

const keyOf = (property: Node): string | undefined => {
  if (property['computed'] === true) return undefined
  const key = child(property, 'key')
  return nameOf(key) ?? stringOf(key)
}

type Slot = {
  readonly id: string
  readonly cap: number
  /** Attribute and object-key names the slot reads. */
  readonly names: readonly string[]
  /** Parts whose `title` attribute is this slot too. */
  readonly titleParts?: ReadonlySet<string>
  readonly fix: string
  readonly fixture: string
}

const NEXT =
  'A reasoned per-line waiver where the text is a quotation or a name the app does not own'

/** The tag of the element an attribute sits on. */
const tagOf = (attribute: Node): string | undefined => {
  const opening = attribute['parent'] as Node | undefined
  return opening?.type === 'JSXOpeningElement' ? nameOf(child(opening, 'name')) : undefined
}

function slotForm(slot: Slot): AstForm {
  const { id, cap, names, titleParts } = slot
  const check = (report: (node: Node, detail: string) => void, node: Node, name: string): void => {
    const text = textOf(node)?.trim()
    if (text === undefined) return
    const words = wordCount(text)
    if (words > cap)
      report(node, `${name} ${quoted(text)} is ${words} words, over the cap of ${cap}`)
  }
  return {
    id,
    fix: slot.fix,
    next: NEXT,
    fixture: slot.fixture,
    detect: ({ context, report }): Visitor => {
      if (isTestFile(context)) return {}
      const parts = new Set<string>()
      const charts = new Set<string>()
      const isChart = (attribute: Node): boolean => charts.has(tagOf(attribute) ?? '')
      return {
        ImportDeclaration(node) {
          const source = stringOf(child(node, 'source'))
          if (source === 'basalt-ui/charts') {
            for (const spec of children(node, 'specifiers')) {
              const local = nameOf(child(spec, 'local'))
              if (local !== undefined) charts.add(local)
            }
          }
          if (titleParts === undefined || !isBasaltSource(source)) return
          for (const spec of children(node, 'specifiers')) {
            if (spec.type !== 'ImportSpecifier') continue
            const imported = child(spec, 'imported')
            const name = nameOf(imported) ?? stringOf(imported)
            const local = nameOf(child(spec, 'local'))
            if (name !== undefined && local !== undefined && titleParts.has(name)) parts.add(local)
          }
        },
        JSXAttribute(node) {
          const name = nameOf(child(node, 'name'))
          if (name === undefined) return
          if (name === 'title') {
            if (!parts.has(tagOf(node) ?? '')) return
          } else if (!names.includes(name)) return
          if (name === 'label' && isChart(node)) return
          const value = child(node, 'value')
          check(
            report,
            value?.type === 'JSXExpressionContainer'
              ? (child(value, 'expression') ?? value)
              : (value ?? node),
            name,
          )
        },
        Property(node) {
          if ((node['parent'] as Node | undefined)?.type !== 'ObjectExpression') return
          const key = keyOf(node)
          if (key === undefined || !names.includes(key)) return
          const value = child(node, 'value')
          if (value) check(report, value, key)
        },
      }
    },
  }
}

const label = slotForm({
  id: 'label',
  cap: 4,
  names: ['label'],
  titleParts: TITLE_PARTS,
  fix: 'Name the measure in at most 4 words; the formula or method goes to the page doc, a definition to the glossary (InfoHint)',
  fixture: 'app-copy/label.tsx',
})

const subtitle = slotForm({
  id: 'subtitle',
  cap: 5,
  names: ['subtitle', 'caption'],
  fix: 'State the period or scope in at most 5 words ("Last 30 days"); the formula or method goes to the page doc, a definition to the glossary (InfoHint)',
  fixture: 'app-copy/subtitle.tsx',
})

const tooltip = slotForm({
  id: 'tooltip',
  cap: 8,
  names: ['tooltip'],
  fix: 'Say what the control or figure is in at most 8 words; the formula or method goes to the page doc, a definition to the glossary',
  fixture: 'app-copy/tooltip.tsx',
})

const info = slotForm({
  id: 'info',
  cap: 25,
  names: ['info'],
  fix: 'Keep the definition to at most 25 words; the formula or method goes to the page doc, the definition to the glossary (defineGlossary)',
  fixture: 'app-copy/info.tsx',
})

export const appCopyRules = defineRules({
  'app-copy': {
    family: 'structure',
    profiles: ['app'],
    zonesOff: ['vendored'],
    grace: true,
    defect:
      'lens W06 counted 63 info texts in Argo at 30.5 words on average and up to 82, against 3.4 words for the five tooltips of the Planning Poker room; no check read an app text, so the filler the two removed rules made came back',
    forms: [label, subtitle, tooltip, info],
  },
})
