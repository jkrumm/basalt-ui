/**
 * `toggleSlot` is worth its name only while its import graph stays small: a popup, a sheet or a kind
 * renderer imported anywhere under it lands in a static site's island.
 */
import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const transpiler = new Bun.Transpiler({ loader: 'tsx' })

/** Every module `entry` reaches by an import that survives the transpile (type imports do not). */
function reached(entry: string): { files: string[]; packages: string[] } {
  const files = new Set<string>()
  const packages = new Set<string>()
  const walk = (file: string): void => {
    if (files.has(file)) return
    files.add(file)
    for (const { path } of transpiler.scanImports(readFileSync(file, 'utf8'))) {
      if (!path.startsWith('.')) {
        packages.add(path)
        continue
      }
      const base = resolve(dirname(file), path)
      const next = [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((f) => existsSync(f))
      if (next !== undefined) walk(next)
    }
  }
  walk(entry)
  return { files: [...files], packages: [...packages] }
}

test('toggleSlot reaches the segmented and switch primitives of Base UI and no other', () => {
  const { files, packages } = reached(join(import.meta.dir, 'toggle-slot.tsx'))
  const primitives = packages.filter((p) => p.startsWith('@base-ui/react')).toSorted()
  expect(primitives).toEqual([
    '@base-ui/react/button',
    '@base-ui/react/switch',
    '@base-ui/react/toggle',
    '@base-ui/react/toggle-group',
  ])
  expect(
    files.filter((f) => /renderers|filter-set|control-home|popover|sheet|select/.test(f)),
  ).toEqual([])
})
