/**
 * `src/cli` has no cycle of runtime imports. A command that imports the dispatcher (`index.ts`) reaches every other
 * command, and `scripts/unit-select.ts` follows imports: one such edge makes a change to any command select the tests of
 * all of them. What commands share is `project.ts`. Type-only imports are no edge: the transpiler drops them.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

import { describe, expect, it } from 'bun:test'

const CLI = import.meta.dir

const transpiler = new Bun.Transpiler({ loader: 'ts' })

/** The `src/cli` module a relative specifier names; null for a dependency or a module outside `src/cli`. */
function moduleOf(importer: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null
  const base = resolve(dirname(importer), specifier)
  const file = [base, `${base}.ts`, join(base, 'index.ts')].find(
    (path) => path.endsWith('.ts') && existsSync(path),
  )
  return file?.startsWith(`${CLI}/`) ? file : null
}

function importsOf(file: string): string[] {
  return transpiler
    .scanImports(readFileSync(file, 'utf8'))
    .flatMap(({ path }) => moduleOf(file, path) ?? [])
}

/** Every cycle a depth-first walk closes, as `a.ts -> b.ts -> a.ts`; empty exactly when the graph has none. */
function cycles(graph: ReadonlyMap<string, readonly string[]>): string[] {
  const found: string[] = []
  const done = new Set<string>()
  const walk = (file: string, trail: readonly string[]): void => {
    const at = trail.indexOf(file)
    if (at !== -1) {
      found.push([...trail.slice(at), file].map((path) => relative(CLI, path)).join(' -> '))
      return
    }
    if (done.has(file)) return
    for (const next of graph.get(file) ?? []) walk(next, [...trail, file])
    done.add(file)
  }
  for (const file of graph.keys()) walk(file, [])
  return found
}

describe('cli import graph', () => {
  const files = readdirSync(CLI, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .map((name) => join(CLI, name))
  const graph = new Map(files.map((file) => [file, importsOf(file)]))

  it('reads the edges from the dispatcher to its commands', () => {
    expect(graph.get(join(CLI, 'index.ts'))).toContain(join(CLI, 'doctor/index.ts'))
  })

  it('has no cycle of runtime imports', () => {
    expect(cycles(graph)).toEqual([])
  })
})
