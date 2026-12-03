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
 */
import shadcn from '@shadcn/lint'

/** The variant factories the bought rules match by name. */
const VARIANT_FACTORIES: ReadonlySet<string> = new Set(['cva', 'tv'])

interface AstNode {
  type: string
  parent?: AstNode | null
  name?: string
  callee?: AstNode
  id?: AstNode | null
  init?: AstNode | null
  declaration?: AstNode | null
  declarations?: AstNode[]
  body?: AstNode[]
}

interface Context {
  report: (descriptor: { node?: AstNode }) => void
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

function insideLocalFactory(node: AstNode | undefined, local: ReadonlySet<string>): boolean {
  for (let at = node; at; at = at.parent ?? undefined) {
    const callee = at.type === 'CallExpression' ? at.callee : undefined
    if (callee?.type === 'Identifier' && callee.name && local.has(callee.name)) return true
  }
  return false
}

function guarded(context: Context): Context {
  let local: ReadonlySet<string> | undefined
  // oxlint freezes its context, so a Proxy cannot answer `report` differently; a child object can.
  return Object.create(context, {
    report: {
      value: (descriptor: { node?: AstNode }) => {
        local ??= localFactories(context.sourceCode?.ast)
        if (!insideLocalFactory(descriptor.node, local)) context.report(descriptor)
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
        (rule.create as (context: Context) => unknown)(guarded(context)),
    },
  ]),
)

/** The plugin oxlint loads through `jsPlugins: ["basalt-ui/lint/shadcn"]`; rules report as `shadcn/<id>`. */
const plugin = { meta: shadcn.meta, rules }

// oxlint-disable-next-line import/no-default-export -- oxlint loads a JS plugin's default export
export default plugin
