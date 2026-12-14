/**
 * A class form that reads an element, not a token: what it looks for may sit in different arguments
 * of one `cn()`, so every class string of one attribute or class call is read together, and the
 * element is reported once.
 *
 * Known limit: a half held in a top-level const that the other half's `cn()` takes by name.
 */
import type { Node, Visitor } from '../../factory'
import { CLASS_CALLEES, classStringVisitor, classTokens, mergeVisitors } from '../../factory'
import { child, nameOf } from '../structure/ast'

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

/** Reports each element whose class tokens `subjectOf` names a subject for. */
export function elementClassVisitor(
  report: (node: Node, subject: string) => void,
  subjectOf: (tokens: readonly string[]) => string | undefined,
): Visitor {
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
          const subject = subjectOf(tokens)
          if (subject !== undefined) report(node, subject)
        }
      },
    },
  ])
}
