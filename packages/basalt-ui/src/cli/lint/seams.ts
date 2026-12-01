/**
 * Every seam the contract names, counted by what is called, from oxlint's own AST: the plugin reads
 * imports, bindings and JSX, so an alias counts and a word in a string or a comment does not.
 * `SEAMS` is the one list: a new seam adds its row here, its detector in the plugin and one use in
 * the fixture of `seams.test.ts`, which fails when a row and a detector part. The plugin is written
 * to a temporary directory and run in one oxlint pass with a config that turns everything else off:
 * it is no lint id and never reports in `lint`. It reads copies with the disable comments spaced
 * out, so no `oxlint-disable` hides a use. It reads one file: a JSX spread of props that an
 * imported value, a member of an object or a computed key gives is outside it.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, extname, join, resolve } from 'node:path'

import { JS_FILE, runOxlint } from './engine'
import type { Project } from './engine'

/** The kinds a record line names, each with what is counted and a word a file must hold to use it. */
export const SEAMS = {
  cell: { counts: 'an own table cell, `c.cell(...)` on a `col<T>()` binding', words: ['cell'] },
  'control-kind': {
    counts: 'a control kind the app declares, `defineControlKind(...)` (a use of one is free)',
    words: ['defineControlKind'],
  },
  'custom-marks': { counts: 'the `marks` function of a `CartesianChart`', words: ['marks'] },
  'custom-series': {
    counts: "a series with `mark: 'custom'`, drawn by its own `draw`",
    words: ['custom'],
  },
  'custom-field': {
    counts:
      "a URL field over the app's own codec, `field.composite(codec)` (a basalt codec is free)",
    words: ['composite'],
  },
  'filter-slot': {
    counts: 'a filter control the page draws, `filterSlot.custom(...)`',
    words: ['filterSlot'],
  },
  'form-control': {
    counts: 'a control the app registers on its form, each key of `createAppForm({ controls })`',
    words: ['createAppForm'],
  },
  'frame-body': {
    counts:
      'a `DataPanel` body, or a `ChartCard` chart or pane, that draws more than one basalt part',
    words: ['DataPanel', 'ChartCard'],
  },
  'frame-region': {
    counts:
      'a `DataPanel` pane chart, or a `StatCard` or `StatCell` chart, that draws more than one basalt part',
    words: ['DataPanel', 'StatCard', 'StatCell'],
  },
  'hand-frame': {
    counts: 'a card frame the app builds from the card parts, each `<CardBand>`',
    words: ['CardBand'],
  },
  'shell-custom': {
    counts:
      "a shell entry the app renders, `{ kind: 'custom', render }` (header action, sidebar block)",
    words: ['custom'],
  },
  'tree-row': {
    counts:
      "a `Tree` row's own glyph, badge or trailing content: each of its `icon`, `badge` and `trailing` functions",
    words: ['Tree'],
  },
} as const satisfies Record<string, { counts: string; words: readonly string[] }>

export type SeamKind = keyof typeof SEAMS

export type SeamUse = { kind: SeamKind; file: string }

/** The id the counter reports under, the dialect `runOxlint` normalises to. */
export const SEAM_COUNT_ID = 'basalt-count/seam'

/**
 * The plugin, plain ESM for oxlint's JS plugin host. File-local by design. A frame slot is free
 * when every value it returns is nothing or one childless element imported from basalt-ui; a value
 * the file does not spell out (a name, a call) counts. Bindings are collected first and every use
 * is judged at the end of the file, so a use above its binding or import counts too.
 */
const PLUGIN = `const unwrap = (node) => {
  while (node && (node.type === 'TSAsExpression' || node.type === 'TSNonNullExpression' || node.type === 'TSSatisfiesExpression' || node.type === 'ParenthesizedExpression')) node = node.expression
  return node
}
const keyOf = (property) => (property?.type === 'Property' && !property.computed ? (property.key?.name ?? property.key?.value) : undefined)
const propertyOf = (object, name) => (object?.properties ?? []).find((p) => keyOf(p) === name)
const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration'])
const returnsOf = (node, found) => {
  if (node == null || typeof node.type !== 'string' || FUNCTIONS.has(node.type)) return found
  if (node.type === 'ReturnStatement') {
    found.push(node.argument)
    return found
  }
  for (const key of ['body', 'consequent', 'alternate', 'cases', 'block', 'handler', 'finalizer']) {
    const child = node[key]
    for (const c of Array.isArray(child) ? child : [child]) returnsOf(c, found)
  }
  return found
}
/** What calling a function gives: an arrow's own expression, or each value a block returns. */
const returned = (fn) => (fn.body?.type === 'BlockStatement' ? returnsOf(fn.body, []) : [fn.body])
const rule = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const named = { col: new Set(['col']), CartesianChart: new Set(['CartesianChart']), filterSlot: new Set(['filterSlot']), field: new Set(['field']), DataPanel: new Set(['DataPanel']), ChartCard: new Set(['ChartCard']), StatCard: new Set(['StatCard']), StatCell: new Set(['StatCell']), defineControlKind: new Set(['defineControlKind']), createAppForm: new Set(['createAppForm']), Tree: new Set(['Tree']), CardBand: new Set(['CardBand']) }
    const shipped = new Set()
    const bindings = new Set()
    const aliases = []
    const bare = new Set()
    /** Name to every initialiser declared under it: two scopes share a name, and a use is never missed. */
    const objects = new Map()
    const members = []
    const calls = []
    const composites = []
    const elements = []
    const report = (node, kind) => context.report({ node, message: kind })
    const is = (name, local) => named[name].has(local)
    const isFactoryCall = (node) => {
      const call = unwrap(node)
      return call?.type === 'CallExpression' && call.callee?.type === 'Identifier' && is('col', call.callee.name)
    }
    const rootName = (name) => (name?.type === 'JSXMemberExpression' ? rootName(name.object) : name?.name)
    const isNothing = (node) => node == null || (node.type === 'Literal' && (node.value === null || node.value === false)) || (node.type === 'Identifier' && node.name === 'undefined')
    const isShipped = (node) => {
      const value = unwrap(node)
      if (isNothing(value)) return true
      if (value.type === 'ConditionalExpression') return isShipped(value.consequent) && isShipped(value.alternate)
      if (value.type === 'LogicalExpression' && value.operator === '&&') return isShipped(value.right)
      if (value.type !== 'JSXElement' || !shipped.has(rootName(value.openingElement.name))) return false
      return (value.children ?? []).every((c) => c.type === 'JSXText' && c.value.trim() === '')
    }
    const drawsOwn = (node) => {
      const slot = unwrap(node)
      if (isNothing(slot)) return false
      if (slot.type === 'ConditionalExpression') return drawsOwn(slot.consequent) || drawsOwn(slot.alternate)
      if (!FUNCTIONS.has(slot.type)) return true
      return !returned(slot).every(isShipped)
    }
    /** One use when any value the prop can take draws the app's own content. */
    const slot = (candidates, kind) => {
      const own = candidates.find((node) => node != null && drawsOwn(node))
      if (own !== undefined) report(own, kind)
    }
    /** The values a logical expression gives: \`a && b\` gives \`b\`; \`a || b\` and \`a ?? b\` either. */
    const sides = (node) => (node.operator === '&&' ? [node.right] : [node.left, node.right])
    /** \`chart\` of an object literal slot (\`pane\`, one of \`panes\`); a value the file hides counts. */
    const holder = (node, kind) => {
      const value = unwrap(node)
      if (isNothing(value)) return
      if (value.type === 'ConditionalExpression') {
        holder(value.consequent, kind)
        holder(value.alternate, kind)
      } else if (value.type === 'LogicalExpression') for (const side of sides(value)) holder(side, kind)
      else if (value.type === 'ArrayExpression') for (const item of value.elements) holder(item, kind)
      else if (value.type === 'ObjectExpression') slot(spreadOf(value, new Set()).filter((p) => keyOf(p) === 'chart').map((p) => p.value), kind)
      else report(value, kind)
    }
    /** Every property a JSX spread can give: both branches, and an object the same file names. */
    const spreadOf = (node, seen) => {
      const value = unwrap(node)
      if (value?.type === 'LogicalExpression') return sides(value).flatMap((side) => spreadOf(side, seen))
      if (value?.type === 'ConditionalExpression') return [...spreadOf(value.consequent, seen), ...spreadOf(value.alternate, seen)]
      if (value?.type === 'Identifier') {
        if (seen.has(value.name)) return []
        const next = new Set([...seen, value.name])
        return (objects.get(value.name) ?? []).flatMap((init) => spreadOf(init, next))
      }
      if (value?.type === 'CallExpression') return calledBy(value, seen).flatMap((made) => spreadOf(made.value, made.seen))
      if (value?.type !== 'ObjectExpression') return []
      return value.properties.flatMap((p) => (p.type === 'SpreadElement' ? spreadOf(p.argument, seen) : [p]))
    }
    /** The functions a value stands for: itself, a same-file name's, or the one \`useCallback\` wraps. */
    const functionsOf = (node, seen) => {
      const value = unwrap(node)
      if (FUNCTIONS.has(value?.type)) return [value]
      if (value?.type === 'CallExpression' && (value.callee?.name ?? value.callee?.property?.name) === 'useCallback') return functionsOf(value.arguments[0], seen)
      if (value?.type !== 'Identifier' || seen.has(value.name)) return []
      const next = new Set([...seen, value.name])
      return (objects.get(value.name) ?? []).flatMap((init) => functionsOf(init, next))
    }
    /** The values a call returns: \`useMemo\`'s callback, or a function the same file declares. */
    const calledBy = (call, seen) => {
      const callee = unwrap(call.callee)
      const name = callee?.type === 'MemberExpression' ? callee.property?.name : callee?.name
      if (name === undefined || seen.has(name)) return []
      const memo = name === 'useMemo'
      const next = memo ? seen : new Set([...seen, name])
      const made = memo ? functionsOf(call.arguments[0], seen) : callee.type === 'Identifier' ? functionsOf(callee, seen) : []
      return made.flatMap((fn) => returned(fn).map((value) => ({ value, seen: next })))
    }
    /** One node per control a \`controls\` value registers: each own key, and once each value the file hides. */
    const controlLines = (node, seen) => {
      const value = unwrap(node)
      if (value == null) return []
      if (value.type === 'ObjectExpression') return value.properties.flatMap((p) => (p.type === 'SpreadElement' ? controlLines(p.argument, seen) : [p]))
      if (value.type === 'Identifier' && !seen.has(value.name) && (objects.get(value.name) ?? []).length > 0) {
        const next = new Set([...seen, value.name])
        return objects.get(value.name).flatMap((init) => controlLines(init, next))
      }
      return [value]
    }
    const judge = (element) => {
      const name = element.name?.type === 'JSXMemberExpression' ? element.name.property?.name : element.name?.name
      // Every value a prop can take. Which one wins at run time is not worked out, so a record
      // can hold a line too many and never one too few.
      const values = new Map()
      const add = (key, value) => values.set(key, [...(values.get(key) ?? []), value])
      for (const a of element.attributes ?? []) {
        if (a.type === 'JSXAttribute') {
          add(a.name?.name, a.value?.type === 'JSXExpressionContainer' ? a.value.expression : a.value)
        } else if (a.type === 'JSXSpreadAttribute') {
          for (const p of spreadOf(a.argument, new Set())) if (keyOf(p) !== undefined) add(keyOf(p), p.value)
        }
      }
      const all = (key) => values.get(key) ?? []
      if (is('CartesianChart', name)) {
        const marks = all('marks').find((node) => node != null && !isNothing(unwrap(node)))
        if (marks !== undefined) report(marks, 'custom-marks')
      }
      if (is('DataPanel', name)) {
        slot(all('body'), 'frame-body')
        for (const pane of all('pane')) holder(pane, 'frame-region')
      }
      if (is('ChartCard', name)) {
        slot(all('chart'), 'frame-body')
        for (const panes of all('panes')) holder(panes, 'frame-body')
      }
      if (is('StatCard', name) || is('StatCell', name)) slot(all('chart'), 'frame-region')
      if (is('CardBand', name)) report(element, 'hand-frame')
      if (is('Tree', name)) {
        for (const key of ['icon', 'badge', 'trailing']) {
          const own = all(key).find((node) => node != null && !isNothing(unwrap(node)))
          if (own !== undefined) report(own, 'tree-row')
        }
      }
    }
    return {
      ImportDeclaration(node) {
        const source = node.source?.value
        if (typeof source !== 'string' || !(source === 'basalt-ui' || source.startsWith('basalt-ui/'))) return
        for (const s of node.specifiers ?? []) {
          shipped.add(s.local.name)
          if (s.type !== 'ImportSpecifier') continue
          const imported = s.imported?.name ?? s.imported?.value
          if (Object.hasOwn(named, imported)) named[imported].add(s.local.name)
        }
      },
      FunctionDeclaration(node) {
        if (node.id != null) objects.set(node.id.name, [...(objects.get(node.id.name) ?? []), node])
      },
      VariableDeclarator(node) {
        const init = unwrap(node.init)
        if (init == null) return
        if (node.id?.type === 'Identifier') {
          objects.set(node.id.name, [...(objects.get(node.id.name) ?? []), init])
          if (init.type === 'Identifier') aliases.push([node.id.name, init.name])
          else if (init.type === 'CallExpression') aliases.push([node.id.name, init])
          return
        }
        if (node.id?.type === 'ObjectPattern' && (init.type === 'CallExpression' || init.type === 'Identifier')) {
          for (const p of node.id.properties ?? []) {
            if (keyOf(p) === 'cell' && p.value?.type === 'Identifier') bare.add([p.value.name, init])
          }
        }
      },
      CallExpression(node) {
        const callee = unwrap(node.callee)
        if (callee?.type === 'Identifier') {
          calls.push([callee.name, node])
          return
        }
        if (callee?.type !== 'MemberExpression' || callee.computed) return
        const property = callee.property?.name
        const object = unwrap(callee.object)
        if (property === 'cell') members.push([object, node])
        else if (property === 'custom' && object?.type === 'Identifier') composites.push(['filterSlot', object.name, node])
        else if (property === 'composite' && object?.type === 'Identifier') composites.push(['field', object.name, node])
      },
      ObjectExpression(node) {
        const value = (name) => unwrap(propertyOf(node, name)?.value)?.value
        if (value('mark') === 'custom') report(node, 'custom-series')
        if (value('kind') === 'custom' && propertyOf(node, 'render') !== undefined) report(node, 'shell-custom')
      },
      JSXOpeningElement(node) {
        elements.push(node)
      },
      'Program:exit'() {
        for (const [name, from] of aliases) if (typeof from !== 'string' && isFactoryCall(from)) bindings.add(name)
        let grew = true
        while (grew) {
          grew = false
          for (const [name, from] of aliases) {
            if (typeof from === 'string' && bindings.has(from) && !bindings.has(name)) {
              bindings.add(name)
              grew = true
            }
          }
        }
        const isColumns = (node) => isFactoryCall(node) || (node?.type === 'Identifier' && bindings.has(node.name))
        for (const [object, node] of members) if (isColumns(object)) report(node, 'cell')
        const locals = new Set([...bare].filter(([, from]) => isColumns(from)).map(([name]) => name))
        for (const [name, node] of calls) if (locals.has(name)) report(node, 'cell')
        for (const [name, node] of calls) {
          if (is('defineControlKind', name)) report(node, 'control-kind')
          if (!is('createAppForm', name)) continue
          // Each registered control is one line; a value the file does not spell out (a controls
          // object, a spread inside it, the whole options) counts once, so the record never reads low.
          const options = unwrap(node.arguments?.[0])
          const held = spreadOf(options, new Set()).filter((p) => keyOf(p) === 'controls')
          const hidden = options?.type === 'ObjectExpression' && options.properties.some((p) => p.type === 'SpreadElement' && spreadOf(p.argument, new Set()).length === 0)
          if (held.length === 0 && options != null && (options.type !== 'ObjectExpression' || hidden)) report(options, 'form-control')
          for (const p of held) for (const line of controlLines(p.value, new Set())) report(line, 'form-control')
        }
        for (const [name, local, node] of composites) {
          if (!is(name, local)) continue
          if (name === 'filterSlot') {
            report(node, 'filter-slot')
            continue
          }
          const codec = unwrap(node.arguments?.[0])
          const factory = codec?.type === 'CallExpression' ? unwrap(codec.callee) : undefined
          if (!(factory?.type === 'Identifier' && shipped.has(factory.name))) report(node, 'custom-field')
        }
        for (const element of elements) judge(element)
      },
    }
  },
}
export default { meta: { name: 'basalt-count' }, rules: { seam: rule } }
`

const WORDS = new RegExp(
  `\\b(?:${[...new Set(Object.values(SEAMS).flatMap((s) => s.words))].join('|')})\\b`,
)

/** The disable comments spaced out, so no directive hides a use from the counter. */
const unmuted = (text: string): string =>
  text.replaceAll(/(?:oxlint|eslint)-disable/g, 'seam-counted_')

const isSeamKind = (kind: string): kind is SeamKind => Object.hasOwn(SEAMS, kind)

/** Every seam use over the JS files of `files` (install-relative), in file order. */
export function countSeams(project: Project, files: readonly string[]): SeamUse[] {
  const sources = files.flatMap((rel) => {
    if (!JS_FILE.test(rel)) return []
    const text = readFileSync(resolve(project.root, rel), 'utf8')
    return WORDS.test(text) ? [{ rel, text }] : []
  })
  if (sources.length === 0) return []
  const dir = mkdtempSync(join(tmpdir(), 'basalt-seams-'))
  try {
    const plugin = join(dir, 'count.mjs')
    const config = join(dir, 'oxlintrc.json')
    writeFileSync(plugin, PLUGIN, 'utf8')
    writeFileSync(
      config,
      JSON.stringify({
        plugins: [],
        categories: { correctness: 'off' },
        jsPlugins: [plugin],
        rules: { [SEAM_COUNT_ID]: 'error' },
      }),
      'utf8',
    )
    const byCopy = new Map<string, string>()
    const copies = sources.map(({ rel, text }, i) => {
      const name = `f${i}${extname(rel)}`
      byCopy.set(name, rel)
      const copy = join(dir, name)
      writeFileSync(copy, unmuted(text), 'utf8')
      return copy
    })
    return runOxlint(project, copies, config).flatMap((f) => {
      const file = byCopy.get(basename(f.file))
      if (f.id !== SEAM_COUNT_ID || file === undefined) {
        throw new Error(`the seam count could not read ${file ?? f.file}: ${f.message}`)
      }
      // oxlint may append help text to the message; the kind is its first word.
      const kind = f.message.split(/\s/)[0] ?? ''
      return isSeamKind(kind) ? [{ kind, file }] : []
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
