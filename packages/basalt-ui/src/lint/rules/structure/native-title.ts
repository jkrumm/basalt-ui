/**
 * `basalt/native-title`: a native `title` attribute on an interactive part.
 *
 * - `native-title`: `title` on a `button`, `a`, `input`, `select`, `textarea` or `summary`, on an
 *   intrinsic element with an interactive literal `role`, or on an interactive basalt part imported from
 *   `basalt-ui` (`Button`, `ToolbarButton`, `Input`, ...). The browser's tooltip has no key, no styling, a
 *   1.5 s delay, never shows on touch and is not announced as a description.
 *
 * A heading prop is not read: `Alert`, `CardBand`, `SheetContent`, `PageBar`, `ChartCard` and every part not
 * named above keep their `title`, and an svg `<title>` element is no attribute.
 *
 * Known limits: a `title` forwarded through a spread, a part of your own that wraps a basalt control, and an
 * interactive part imported under a namespace (`import * as B`) are not read.
 */
import type { Node, Visitor } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { child, children, nameOf, stringOf } from '../../ast'

const NATIVE: ReadonlySet<string> = new Set([
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'summary',
])
const ROLES: ReadonlySet<string> = new Set([
  'button',
  'link',
  'menuitem',
  'tab',
  'switch',
  'checkbox',
  'radio',
])
/** The basalt parts that render a control and forward `title` to it. */
const PARTS: ReadonlySet<string> = new Set([
  'Button',
  'CopyButton',
  'ToolbarButton',
  'Input',
  'PasswordInput',
  'Textarea',
  'NativeSelect',
  'SelectTrigger',
  'Checkbox',
  'Switch',
  'SegmentedItem',
  'TabsTrigger',
  'MenuItem',
])

const isBasaltSource = (source: string | undefined): boolean =>
  source === 'basalt-ui' || source?.startsWith('basalt-ui/') === true

const roleOf = (opening: Node): string | undefined => {
  const attr = children(opening, 'attributes').find(
    (entry) => entry.type === 'JSXAttribute' && nameOf(child(entry, 'name')) === 'role',
  )
  const value = child(attr, 'value')
  return stringOf(value) ?? stringOf(child(value, 'expression'))
}

const nativeTitle: AstForm = {
  id: 'native-title',
  fix: 'Wrap the control in Tooltip for a one-line name on an icon, or RichTooltip or Popover (PopoverTrigger openOnHover) for more; the control keeps its aria-label',
  next: 'A reasoned per-line waiver where the browser tooltip is the only option',
  fixture: 'native-title/native-title.tsx',
  detect: ({ report }): Visitor => {
    const parts = new Set<string>()
    return {
      ImportDeclaration(node) {
        if (!isBasaltSource(stringOf(child(node, 'source')))) return
        for (const spec of children(node, 'specifiers')) {
          if (spec.type !== 'ImportSpecifier') continue
          const imported = child(spec, 'imported')
          const name = nameOf(imported) ?? stringOf(imported)
          const local = nameOf(child(spec, 'local'))
          if (name !== undefined && local !== undefined && PARTS.has(name)) parts.add(local)
        }
      },
      JSXAttribute(node) {
        if (nameOf(child(node, 'name')) !== 'title') return
        const opening = node['parent'] as Node | undefined
        if (opening?.type !== 'JSXOpeningElement') return
        const tag = nameOf(child(opening, 'name'))
        if (tag === undefined) return
        const role = roleOf(opening)
        const intrinsic = tag === tag.toLowerCase()
        if (
          intrinsic ? NATIVE.has(tag) || (role !== undefined && ROLES.has(role)) : parts.has(tag)
        ) {
          report(node, `title on <${tag}>`)
        }
      },
    }
  },
}

export const nativeTitleRules = defineRules({
  'native-title': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'repo', 'site'],
    zonesOff: ['vendored'],
    grace: true,
    defect:
      'free-planning-poker owner review: a toolbar icon button carried title={...}, a bare browser tooltip with a 1.5 s delay, no touch and no key, and basalt-ui lint accepted it',
    forms: [nativeTitle],
  },
})
