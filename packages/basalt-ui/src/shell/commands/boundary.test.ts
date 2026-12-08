import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const SHELL = join(import.meta.dir, '..')
const OWNED = [
  ...readdirSync(import.meta.dir).map((file) => join(import.meta.dir, file)),
  join(SHELL, 'chrome.tsx'),
  join(SHELL, 'menu-template.ts'),
].filter(
  (file) => /\.tsx?$/.test(file) && !file.endsWith('.test.ts') && !file.endsWith('.test.tsx'),
)

const BANNED = /from\s+'(cmdk|@radix-ui\/[^']*)'/
const HOTKEYS = /from\s+'@tanstack\/react-hotkeys'/

describe('the commands and chrome sources', () => {
  test('import no cmdk or Radix: the palette is our own', () => {
    expect(OWNED.length).toBeGreaterThan(5)
    for (const file of OWNED)
      expect([file, BANNED.test(readFileSync(file, 'utf8'))]).toEqual([file, false])
  })

  test('bindings.ts is the only file that imports the hotkeys library', () => {
    const importers = OWNED.filter((file) => HOTKEYS.test(readFileSync(file, 'utf8')))
    expect(importers.map((file) => file.slice(import.meta.dir.length + 1))).toEqual(['bindings.ts'])
  })

  test('every other keydown listener in src names why it is not a command', () => {
    const SRC = join(SHELL, '..')
    const ADDS = /addEventListener\(\s*['"]keydown|\[[^\]]*['"]keydown['"]/
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !/\.(test|type-guard|type-test)\.tsx?$/.test(file) &&
        !file.endsWith(join('commands', 'bindings.ts')),
    )
    const unexplained: string[] = []
    for (const file of files) {
      const lines = readFileSync(join(SRC, file), 'utf8').split('\n')
      lines.forEach((line, index) => {
        if (!ADDS.test(line) || line.includes('removeEventListener')) return
        const above = lines.slice(Math.max(0, index - 3), index).join('\n')
        if (!above.includes('key-listener:'))
          unexplained.push(`${relative(SRC, join(SRC, file))}:${index + 1}`)
      })
    }
    expect(files.length).toBeGreaterThan(100)
    expect(unexplained).toEqual([])
  })

  test('the shell reaches no combobox by a static import: the palette loads it when opened', () => {
    const seen = new Set<string>()
    const packages = new Set<string>()
    const walk = (file: string): void => {
      if (seen.has(file)) return
      seen.add(file)
      const loader = file.endsWith('.tsx') ? 'tsx' : 'ts'
      const imports = new Bun.Transpiler({ loader }).scanImports(readFileSync(file, 'utf8'))
      for (const { path, kind } of imports) {
        if (kind !== 'import-statement') continue
        if (!path.startsWith('.')) packages.add(path)
        else if (!/\.(css|json)$/.test(path)) walk(Bun.resolveSync(path, dirname(file)))
      }
    }
    walk(join(SHELL, 'index.ts'))
    const SRC = join(SHELL, '..')
    const reached = [...seen].map((file) => relative(SRC, file))
    expect(reached).toContain(join('shell', 'commands', 'command-palette.tsx'))
    expect(
      [...reached, ...packages].filter((name) =>
        /combobox|autocomplete|core[/\\]list[/\\](engine|popup)/.test(name),
      ),
    ).toEqual([])
  })

  test('the shell barrel exports AppShell and this surface only', () => {
    const barrel = readFileSync(join(SHELL, 'index.ts'), 'utf8')
    const names = [...barrel.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) =>
      (m[1] ?? '')
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean),
    )
    expect(names.toSorted()).toEqual([
      'AppShell',
      'CommandPalette',
      'defineCommands',
      'toMenuTemplate',
      'useHotkey',
      'useWindowChrome',
    ])
  })
})
