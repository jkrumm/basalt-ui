/**
 * `basalt-ui/lint/shadcn` — the bought `@shadcn/lint` plugin with one false positive closed (tooling,
 * no app bundle). Peers: `@shadcn/lint`.
 *
 * The bought rules read the arguments of a call named cva or tv as Tailwind classes by the callee's
 * name alone, so a file's own tv helper, `(room, command) => ...`, has every string argument reported as
 * "no class or variant". Their settings only add helper names, none removes one. This wrapper keeps the
 * plugin name (so rule ids, waivers and messages are unchanged) and drops a report that sits
 * inside a call to a tv or cva the file itself defines as a function. An import of either name, or a
 * binding built by a factory call, stays read as the library's.
 *
 * The same wrapper takes the one report `no-inline-styles` has no answer for: a style built by the
 * custom-property helper of `basalt-ui/core/cn`, at the prop or spread into a literal. The rule reads only
 * an object literal, so it calls a call "dynamic"; the helper is the typed form of that literal, which the
 * rule accepts, so the call is read as the literal it stands for.
 */
import shadcn from '@shadcn/lint'

/** The variant factories the bought rules match by name. */
const VARIANT_FACTORIES: ReadonlySet<string> = new Set(['cva', 'tv'])

interface AstNode {
  type: string
  parent?: AstNode | null
  name?: string
  value?: unknown
  source?: AstNode
  specifiers?: AstNode[]
  imported?: AstNode
  local?: AstNode
  argument?: AstNode
  callee?: AstNode
  id?: AstNode | null
  init?: AstNode | null
  declaration?: AstNode | null
  declarations?: AstNode[]
  body?: AstNode[]
}

interface Descriptor {
  node?: AstNode
}

interface Context {
  report: (descriptor: Descriptor) => void
  sourceCode?: { ast?: AstNode }
}

const FUNCTION_VALUES: ReadonlySet<string> = new Set([
  'ArrowFunctionExpression',
  'FunctionExpression',
])

/** The factory names the program's own top level defines as a function (declared or assigned). */
function localFactories(program: AstNode | undefined): ReadonlySet<string> {
  const local = new Set<string>()
  for (const statement of program?.body ?? []) {
    const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    if (!node) continue
    if (node.type === 'FunctionDeclaration' && node.id?.name) local.add(node.id.name)
    if (node.type !== 'VariableDeclaration') continue
    for (const declarator of node.declarations ?? []) {
      const name = declarator.id?.type === 'Identifier' ? declarator.id.name : undefined
      if (name && declarator.init && FUNCTION_VALUES.has(declarator.init.type)) local.add(name)
    }
  }
  return new Set([...local].filter((name) => VARIANT_FACTORIES.has(name)))
}

/** The package modules that export `vars`: the root, and `core/cn` for an ejected copy. */
const VARS_MODULES: ReadonlySet<string> = new Set(['basalt-ui', 'basalt-ui/core/cn'])

/** The local names the program binds `vars` to by importing it from `basalt-ui` or `basalt-ui/core/cn`. */
function importedVars(program: AstNode | undefined): ReadonlySet<string> {
  const names = new Set<string>()
  for (const statement of program?.body ?? []) {
    if (
      statement.type !== 'ImportDeclaration' ||
      !VARS_MODULES.has(String(statement.source?.value))
    )
      continue
    for (const specifier of statement.specifiers ?? []) {
      const imported = specifier.imported?.name ?? specifier.imported?.value
      if (specifier.type === 'ImportSpecifier' && imported === 'vars' && specifier.local?.name)
        names.add(specifier.local.name)
    }
  }
  return names
}

/** True for a call of the imported `vars`, bare or as the argument of a spread inside a style object. */
function isVarsCall(node: AstNode | undefined, names: ReadonlySet<string>): boolean {
  const call = node?.type === 'SpreadElement' ? node.argument : node
  const callee = call?.type === 'CallExpression' ? call.callee : undefined
  return callee?.type === 'Identifier' && callee.name !== undefined && names.has(callee.name)
}

function insideLocalFactory(node: AstNode | undefined, local: ReadonlySet<string>): boolean {
  for (let at = node; at; at = at.parent ?? undefined) {
    const callee = at.type === 'CallExpression' ? at.callee : undefined
    if (callee?.type === 'Identifier' && callee.name && local.has(callee.name)) return true
  }
  return false
}

function guarded(context: Context, ruleId: string): Context {
  let local: ReadonlySet<string> | undefined
  let varsNames: ReadonlySet<string> | undefined
  // oxlint freezes its context, so a Proxy cannot answer `report` differently; a child object can.
  return Object.create(context, {
    report: {
      value: (descriptor: Descriptor) => {
        local ??= localFactories(context.sourceCode?.ast)
        if (insideLocalFactory(descriptor.node, local)) return
        // A preset `message` replaces the messageId, so the rule and the node it points at decide: the
        // only report of this rule on a call or a spread of one is "dynamic style".
        if (ruleId === 'no-inline-styles') {
          varsNames ??= importedVars(context.sourceCode?.ast)
          if (isVarsCall(descriptor.node, varsNames)) return
        }
        context.report(descriptor)
      },
    },
  }) as Context
}

const rules = Object.fromEntries(
  Object.entries(shadcn.rules).map(([id, rule]) => [
    id,
    {
      ...rule,
      create: (context: Context) =>
        (rule.create as (context: Context) => unknown)(guarded(context, id)),
    },
  ]),
)

/** The plugin oxlint loads through `jsPlugins: ["basalt-ui/lint/shadcn"]`; rules report as `shadcn/<id>`. */
const plugin = { meta: shadcn.meta, rules }

// oxlint-disable-next-line import/no-default-export -- oxlint loads a JS plugin's default export
export default plugin
