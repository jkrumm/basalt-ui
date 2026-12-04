/**
 * `basalt/gradient-text`: text filled with a gradient. It takes two halves, a background clipped to
 * the text and a gradient behind it, so neither class alone reports. Read per element: the halves
 * may sit in different arguments of one `cn()`, or one in `className` and one in `style`.
 *
 * Known limits: a half held in a top-level const that the other half's `cn()` takes by name, a
 * stylesheet rule, and a gradient read from a custom property (`bg-(image:--x)`) are not read.
 */
import type { Node, Visitor } from '../../factory'
import {
  CLASS_CALLEES,
  classStringVisitor,
  classTokens,
  mergeVisitors,
  topLevelConsts,
} from '../../factory'
import type { AstForm } from '../../rule-table'
import { child, children, isNode, nameOf } from '../structure/ast'

const CLIP = /(?:^|:)!?(?:bg-clip-text|\[(?:-webkit-)?background-clip:text\])!?$/
const GRADIENT =
  /(?:^|:)!?-?bg-(?:gradient-to-|linear(?:-|!?$)|radial(?:-|!?$)|conic(?:-|!?$)|\[(?:image:)?(?:repeating-)?(?:linear|radial|conic)-gradient)/

/** The two classes that make a gradient text, or undefined when a half is missing. */
export function textGradient(tokens: readonly string[]): string | undefined {
  const clip = tokens.find((token) => CLIP.test(token))
  const gradient = tokens.find((token) => GRADIENT.test(token))
  return clip === undefined || gradient === undefined ? undefined : `${clip} ${gradient}`
}

/** The attribute, or else the outermost class call, a class string belongs to. */
function ownerOf(node: Node): Node {
  let owner = node
  for (let at: Node | undefined = node; at; at = at['parent'] as Node | undefined) {
    if (at.type === 'JSXAttribute') return at
    if (at.type === 'CallExpression' && CLASS_CALLEES.has(nameOf(child(at, 'callee')) ?? '')) {
      owner = at
    }
  }
  return owner
}

const classGradient: AstForm = {
  id: 'class',
  fix: 'Set the text in one ink, text-foreground, and let size and weight carry it: drop bg-clip-text, the gradient and text-transparent',
  next: 'A reasoned per-line waiver for a logotype',
  fixture: 'class/gradient-text/class.tsx',
  detect: ({ report }): Visitor => {
    const owners = new Map<Node, { node: Node; tokens: string[] }>()
    return mergeVisitors([
      classStringVisitor((node, text) => {
        const owner = ownerOf(node)
        const seen = owners.get(owner) ?? { node, tokens: [] }
        seen.tokens.push(...classTokens(text))
        owners.set(owner, seen)
      }),
      {
        'Program:exit'() {
          for (const { node, tokens } of owners.values()) {
            const subject = textGradient(tokens)
            if (subject !== undefined) report(node, subject)
          }
        },
      },
    ])
  },
}

const CLIP_KEYS: ReadonlySet<string> = new Set([
  'backgroundClip',
  'WebkitBackgroundClip',
  'background-clip',
  '-webkit-background-clip',
])
const FILL_KEYS: ReadonlySet<string> = new Set([
  'background',
  'backgroundImage',
  'background-image',
])

/** Every string a value writes, a same-file const read as its initialiser. */
function stringsOf(node: unknown, consts: ReadonlyMap<string, Node>, depth = 0): string[] {
  if (Array.isArray(node)) return node.flatMap((entry) => stringsOf(entry, consts, depth))
  if (!isNode(node)) return []
  if (node.type === 'Literal') return typeof node['value'] === 'string' ? [node['value']] : []
  if (node.type === 'TemplateElement') return [(node['value'] as { raw: string }).raw]
  if (node.type === 'Identifier') {
    const init = consts.get(node['name'] as string)
    return init === undefined || depth > 2 ? [] : stringsOf(init, consts, depth + 1)
  }
  return Object.entries(node).flatMap(([key, value]) =>
    key === 'parent' || typeof value !== 'object' ? [] : stringsOf(value, consts, depth),
  )
}

const keyOf = (property: Node): string | undefined => {
  if (property.type !== 'Property' || property['computed'] === true) return undefined
  const key = child(property, 'key')
  return nameOf(key) ?? (typeof key?.['value'] === 'string' ? key['value'] : undefined)
}

type StyleHalves = { clip: Node | undefined; gradient: boolean }

function halvesOf(object: Node, consts: ReadonlyMap<string, Node>): StyleHalves {
  let clip: Node | undefined
  let gradient = false
  for (const property of children(object, 'properties')) {
    const key = keyOf(property) ?? ''
    const value = child(property, 'value')
    if (CLIP_KEYS.has(key) && value?.['value'] === 'text') clip = property
    if (FILL_KEYS.has(key)) {
      gradient ||= stringsOf(value, consts).some((text) => text.includes('gradient('))
    }
  }
  return { clip, gradient }
}

const styleGradient: AstForm = {
  id: 'style-object-gradient',
  fix: "Set the text in one ink, color: 'var(--basalt-ink)', and let size and weight carry it: drop backgroundClip: 'text', the gradient and the transparent fill",
  next: 'A reasoned per-line waiver for a logotype',
  fixture: 'class/gradient-text/style-object-gradient.tsx',
  detect: ({ report }): Visitor => {
    let consts: ReadonlyMap<string, Node> = new Map()
    return {
      Program(node) {
        consts = topLevelConsts(node)
      },
      // Both halves in one object, a style attribute or a style const.
      ObjectExpression(node) {
        const { clip, gradient } = halvesOf(node, consts)
        if (clip !== undefined && gradient) report(clip, "backgroundClip: 'text'")
      },
      // One half in `className`, the other in `style`.
      JSXOpeningElement(node) {
        const attributes = new Map(
          children(node, 'attributes')
            .filter((attr) => attr.type === 'JSXAttribute')
            .map((attr) => [nameOf(child(attr, 'name')), child(attr, 'value')]),
        )
        const style = child(attributes.get('style'), 'expression')
        const object = style?.type === 'Identifier' ? consts.get(style['name'] as string) : style
        if (object?.type !== 'ObjectExpression') return
        const tokens = stringsOf(
          attributes.get('className') ?? attributes.get('class'),
          consts,
        ).flatMap(classTokens)
        const { clip, gradient } = halvesOf(object, consts)
        if (clip !== undefined && !gradient && tokens.some((token) => GRADIENT.test(token))) {
          report(node, "backgroundClip: 'text'")
        }
        if (clip === undefined && gradient) {
          const clipped = tokens.find((token) => CLIP.test(token))
          if (clipped !== undefined) report(node, clipped)
        }
      },
    }
  },
}

export const GRADIENT_TEXT_FORMS = [classGradient, styleGradient] as const
