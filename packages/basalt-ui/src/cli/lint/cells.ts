/**
 * The `cells` count of `lint --stats` and `doctor`: every `.cell(` on a binding made by `col<T>()`,
 * read from oxlint's own AST, so `const c = col<Row>(); c.cell(...)`, an alias of it, a destructured
 * `cell` and a direct `col<Row>().cell(...)` all count, and a `.cell` on anything else does not.
 * The counter is a plugin of its own, written to a temporary directory and run in one oxlint pass
 * with a config that turns everything else off: it is no lint id, never reports in `lint`, and the
 * id ceiling is untouched. Only files whose text names `cell` are parsed.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { JS_FILE, runOxlint } from './engine'
import type { Project } from './engine'

/** The id the counter reports under, the dialect `runOxlint` normalises to. */
export const CELL_COUNT_ID = 'basalt-count/cell'

const MENTIONS_CELL = /\bcell\b/

/**
 * The plugin, plain ESM for oxlint's JS plugin host. File-local by design: names imported as `col`
 * from `basalt-ui/table` (and a bare `col`) make bindings, `const` aliases follow them, and each
 * `.cell(` on one is reported once at the end of the file, so a use above its binding counts too.
 */
const PLUGIN = `const unwrap = (node) => {
  while (node && (node.type === 'TSAsExpression' || node.type === 'TSNonNullExpression' || node.type === 'TSSatisfiesExpression' || node.type === 'ParenthesizedExpression')) node = node.expression
  return node
}
const rule = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const factories = new Set(['col'])
    const bindings = new Set()
    const aliases = []
    const bare = new Set()
    const members = []
    const calls = []
    const isFactoryCall = (node) => {
      const call = unwrap(node)
      return call?.type === 'CallExpression' && call.callee?.type === 'Identifier' && factories.has(call.callee.name)
    }
    return {
      ImportDeclaration(node) {
        if (node.source?.value !== 'basalt-ui/table') return
        for (const s of node.specifiers ?? []) {
          if (s.type === 'ImportSpecifier' && (s.imported?.name ?? s.imported?.value) === 'col') factories.add(s.local.name)
        }
      },
      VariableDeclarator(node) {
        const init = unwrap(node.init)
        if (init == null) return
        if (node.id?.type === 'Identifier') {
          if (isFactoryCall(init)) bindings.add(node.id.name)
          else if (init.type === 'Identifier') aliases.push([node.id.name, init.name])
          return
        }
        if (node.id?.type === 'ObjectPattern' && (isFactoryCall(init) || init.type === 'Identifier')) {
          for (const p of node.id.properties ?? []) {
            const key = p.key?.name ?? p.key?.value
            if (p.type === 'Property' && key === 'cell' && p.value?.type === 'Identifier') {
              bare.add([p.value.name, isFactoryCall(init) ? null : init.name])
            }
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
        if ((callee.property?.name ?? '') !== 'cell') return
        const object = unwrap(callee.object)
        if (isFactoryCall(object)) context.report({ node, message: 'cell' })
        else if (object?.type === 'Identifier') members.push([object.name, node])
      },
      'Program:exit'() {
        let grew = true
        while (grew) {
          grew = false
          for (const [name, from] of aliases) {
            if (bindings.has(from) && !bindings.has(name)) {
              bindings.add(name)
              grew = true
            }
          }
        }
        for (const [name, node] of members) if (bindings.has(name)) context.report({ node, message: 'cell' })
        const locals = new Set([...bare].filter(([, from]) => from === null || bindings.has(from)).map(([name]) => name))
        for (const [name, node] of calls) if (locals.has(name)) context.report({ node, message: 'cell' })
      },
    }
  },
}
export default { meta: { name: 'basalt-count' }, rules: { cell: rule } }
`

/** Own cells (`c.cell`) over the JS files of `files`, install-relative. */
export function countCells(project: Project, files: readonly string[]): number {
  const targets = files.filter(
    (rel) =>
      JS_FILE.test(rel) && MENTIONS_CELL.test(readFileSync(resolve(project.root, rel), 'utf8')),
  )
  if (targets.length === 0) return 0
  const dir = mkdtempSync(join(tmpdir(), 'basalt-cells-'))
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
        rules: { [CELL_COUNT_ID]: 'error' },
      }),
      'utf8',
    )
    return runOxlint(project, targets, config).filter((f) => f.id === CELL_COUNT_ID).length
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
