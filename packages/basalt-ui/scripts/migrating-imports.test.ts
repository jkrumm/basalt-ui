/**
 * No removing row of the migration ledger names something an app can still import, and no prop row
 * names a type. Resolution goes through the TypeScript checker over the src barrels each
 * `package.json#exports` `types` path mirrors (dist/X.d.ts ⇄ src/X.ts[x]), so no build is needed and
 * type-only exports count.
 */
import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

import { REMOVING } from '../src/cli/migrate'
import { loadAreas } from './release-migrating'

const PKG = join(import.meta.dir, '..')
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function subpathEntries(): Map<string, string> {
  const pkg: unknown = JSON.parse(readFileSync(join(PKG, 'package.json'), 'utf8'))
  const exportsMap = isRecord(pkg) ? pkg.exports : undefined
  if (!isRecord(exportsMap)) throw new Error('package.json#exports is missing or not an object')
  const entries = new Map<string, string>()
  for (const [key, value] of Object.entries(exportsMap)) {
    if (typeof value === 'string' || value === null) continue
    if (!isRecord(value))
      throw new Error(`package.json#exports["${key}"] is neither a string nor an object`)
    if (value.types === undefined) continue
    if (typeof value.types !== 'string')
      throw new Error(`package.json#exports["${key}"].types is not a string`)
    if (value.types.includes('*')) continue // wildcard (`./ui/*`): no single entry
    const stem = value.types.replace(/^\.\/dist\//, 'src/').replace(/\.d\.ts$/, '')
    const file = [`${stem}.ts`, `${stem}.tsx`].map((f) => join(PKG, f)).find((f) => existsSync(f))
    if (!file) throw new Error(`no src entry for ${key} (${value.types})`)
    entries.set(key === '.' ? 'basalt-ui' : `basalt-ui/${key.slice(2)}`, file)
  }
  return entries
}

/** Per specifier, each exported name and whether it is a value (a type-only export is not). */
function exportedNames(entries: Map<string, string>): Map<string, Map<string, boolean>> {
  const config = ts.getParsedCommandLineOfConfigFile(
    join(PKG, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      },
    },
  )
  if (!config) throw new Error('tsconfig.json did not parse')
  const program = ts.createProgram([...entries.values()], config.options)
  const checker = program.getTypeChecker()
  const names = new Map<string, Map<string, boolean>>()
  const isValue = (symbol: ts.Symbol): boolean => {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    return (target.flags & ts.SymbolFlags.Value) !== 0
  }
  for (const [specifier, file] of entries) {
    const source = program.getSourceFile(file)
    const moduleSymbol = source && checker.getSymbolAtLocation(source)
    if (!moduleSymbol) throw new Error(`${specifier}: ${file} has no module symbol`)
    const exported = checker.getExportsOfModule(moduleSymbol)
    names.set(specifier, new Map(exported.map((s) => [s.name, isValue(s)])))
  }
  return names
}

describe('migration rows against the exports', () => {
  // `export-surface` holds no `./core/*` eject path and no type: the checker sees both.
  const names = exportedNames(subpathEntries())

  // The attribute gate reads `<Name attr=`: a type there is never written as a tag.
  test('no removed-prop or renamed-prop row names an exported type', () => {
    const typed = loadAreas()
      .flatMap((a) => a.rows)
      .filter((r) => r.kind === 'removed-prop' || r.kind === 'renamed-prop')
      .filter((r) => {
        const [module = '', path = ''] = r.from.split('#')
        return names.get(module)?.get(path.split('.')[0] ?? '') === false
      })
      .map((r) => `${r.id}: ${r.from}`)
    expect(typed).toEqual([])
  })

  test('no removing row names a bare symbol or type an app can still import', () => {
    const stays = loadAreas()
      .flatMap((a) => a.rows)
      .filter((r) => REMOVING.has(r.kind))
      .filter((r) => {
        const [module = '', symbol = ''] = r.from.split('#')
        return names.get(module)?.has(symbol) === true
      })
      .map((r) => `${r.id}: ${r.from}`)
    expect(stays).toEqual([])
  })
})
