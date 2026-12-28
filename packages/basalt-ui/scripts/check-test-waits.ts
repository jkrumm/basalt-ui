/**
 * check-test-waits: a test waits for a signal, never for a number of milliseconds and never for
 * an answer it does not read.
 *
 * Flags, in `src/**` test files (`*.test.ts(x)` and `*.test-support.ts(x)`), every call of
 * `setTimeout` that passes a delay (two or more arguments): `setTimeout(r, 20)`, `setTimeout(done, 0)`
 * and a deferred event `setTimeout(() => emit(), 50)` alike. The fix is in the test: await the
 * observable change with `settle({ until })` from `tests/support/settle.ts`, resolve a deferred
 * promise, or inject the clock. A timer with no delay argument is not a wait and is not flagged.
 *
 * Flags, in every TypeScript file under `apps/`, `packages/`, `scripts/` and `tests/`, a `waitForFunction` call whose inline predicate is
 * `async`: it returns a Promise, which is truthy, so the wait ends on the first poll whatever the
 * Promise resolves to. The fix is to poll inside one `evaluate` that awaits and throws on timeout,
 * or to make the predicate synchronous.
 *
 * Usage: bun packages/basalt-ui/scripts/check-test-waits.ts [--root <package dir>]
 * Exit 0 clean, 1 with one `file:line  message` per finding.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'

const TEST_FILE = /\.test(-support)?\.(ts|tsx)$/

export type Finding = { file: string; line: number; message: string }

function walk(dir: string, matches: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory())
      return entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')
        ? []
        : walk(path, matches)
    return matches.test(entry.name) ? [path] : []
  })
}

/** `setTimeout(...)` or `window.setTimeout(...)` / `globalThis.setTimeout(...)`. */
function isSetTimeoutCall(node: ts.CallExpression): boolean {
  const callee = node.expression
  if (ts.isIdentifier(callee)) return callee.text === 'setTimeout'
  return ts.isPropertyAccessExpression(callee) && callee.name.text === 'setTimeout'
}

const SOURCE_FILE = /\.(ts|tsx|mts|cts)$/
const REPO_DIRS = ['apps', 'packages', 'scripts', 'tests']

function parse(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

function isAsyncPredicate(node: ts.Node): boolean {
  if (!ts.isCallExpression(node)) return false
  const callee = node.expression
  if (!ts.isPropertyAccessExpression(callee) || callee.name.text !== 'waitForFunction') return false
  const [predicate] = node.arguments
  return (
    predicate !== undefined &&
    (ts.isArrowFunction(predicate) || ts.isFunctionExpression(predicate)) &&
    (ts.getCombinedModifierFlags(predicate) & ts.ModifierFlags.Async) !== 0
  )
}

export function checkAsyncPredicates(repoRoot: string): Finding[] {
  const findings: Finding[] = []
  const files = REPO_DIRS.map((dir) => join(repoRoot, dir))
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => walk(dir, SOURCE_FILE))
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    if (!text.includes('waitForFunction')) continue
    const source = parse(file, text)
    const visit = (node: ts.Node): void => {
      if (isAsyncPredicate(node)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
        findings.push({
          file: relative(repoRoot, file),
          line: line + 1,
          message:
            'async waitForFunction predicate: its Promise is truthy, so the wait ends at once (poll inside one evaluate)',
        })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return findings
}

export function checkTestWaits(packageRoot: string): Finding[] {
  const src = join(packageRoot, 'src')
  const findings: Finding[] = []

  for (const file of walk(src, TEST_FILE)) {
    const source = parse(file, readFileSync(file, 'utf8'))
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
  const findings = [...checkTestWaits(root), ...checkAsyncPredicates(join(root, '../..'))]
  for (const f of findings) console.error(`${f.file}:${f.line}  ${f.message}`)
  if (findings.length > 0) {
    console.error(`check-test-waits: ${findings.length} wait(s) that wait for no signal`)
    process.exit(1)
  }
}
