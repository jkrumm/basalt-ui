/**
 * check-test-waits: a src test waits for a signal, never for a number of milliseconds.
 *
 * Flags, in `src/**` test files (`*.test.ts(x)` and `*.test-support.ts(x)`), every call of
 * `setTimeout` that passes a delay (two or more arguments): `setTimeout(r, 20)`, `setTimeout(done, 0)`
 * and a deferred event `setTimeout(() => emit(), 50)` alike. The fix is in the test: await the
 * observable change with `settle({ until })` from `tests/support/settle.ts`, resolve a deferred
 * promise, or inject the clock. A timer with no delay argument is not a wait and is not flagged.
 *
 * Usage: bun packages/basalt-ui/scripts/check-test-waits.ts [--root <package dir>]
 * Exit 0 clean, 1 with one `file:line  message` per finding.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'

const TEST_FILE = /\.test(-support)?\.(ts|tsx)$/

export type Finding = { file: string; line: number; message: string }

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...walk(path))
    } else if (TEST_FILE.test(entry.name)) out.push(path)
  }
  return out
}

/** `setTimeout(...)` or `window.setTimeout(...)` / `globalThis.setTimeout(...)`. */
function isSetTimeoutCall(node: ts.CallExpression): boolean {
  const callee = node.expression
  if (ts.isIdentifier(callee)) return callee.text === 'setTimeout'
  return ts.isPropertyAccessExpression(callee) && callee.name.text === 'setTimeout'
}

export function checkTestWaits(packageRoot: string): Finding[] {
  const src = join(packageRoot, 'src')
  const findings: Finding[] = []

  for (const file of walk(src)) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    )
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && isSetTimeoutCall(node) && node.arguments.length >= 2) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
        findings.push({
          file: relative(packageRoot, file),
          line: line + 1,
          message:
            'setTimeout with a delay in a test: await a signal (settle({ until }) from tests/support/settle)',
        })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return findings
}

if (import.meta.main) {
  const flag = process.argv.indexOf('--root')
  const root = flag === -1 ? join(import.meta.dirname, '..') : resolve(process.argv[flag + 1] ?? '')
  const findings = checkTestWaits(root)
  for (const f of findings) console.error(`${f.file}:${f.line}  ${f.message}`)
  if (findings.length > 0) {
    console.error(`check-test-waits: ${findings.length} timed wait(s) in src tests`)
    process.exit(1)
  }
}
