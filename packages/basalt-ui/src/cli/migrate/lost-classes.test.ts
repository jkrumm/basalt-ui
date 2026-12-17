import { describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { takeCensus } from './census'
import { lostClasses } from './lost-classes'

function scan(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'lost-classes-'))
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text)
    return lostClasses(takeCensus(dir))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const counts = (uses: readonly { name: string; count: number }[]) =>
  Object.fromEntries(uses.map((u) => [u.name, u.count]))

const APP = `export const A = () => (
  <div className="sm:flex lg:grid max-sm:hidden 2xl:max-w-screen-2xl md:flex xl:block">
    <p className="rounded shadow-sm text-xl bg-blue-500/50 text-card-foreground rounded-t-lg" />
    <p className={cn('rounded', 'sm:rounded-xs')} />
    <p className="rounded-card rounded-full shadow-none text-sm @max-lg:hidden w-[var(--x:1)]" />
  </div>
)
const copy = 'a rounded corner casts a shadow'
const kind = 'shadow'
const inject = \`(() => {
  const name = (el) => el.tagName + '#' + el.id
  return name(active) === focused && ok ? [] : [name(active) + ' shadow']
})()\`
const t = \`p-2 \${open ? 'sm:grid' : ''}\`
`

describe('lostClasses', () => {
  test('counts the dead names by variant and utility, and leaves live ones and prose', () => {
    const { lost, moved } = scan({ 'a.tsx': APP })
    expect(counts(lost)).toEqual({
      'sm:': 3,
      'lg:': 1,
      'max-sm:': 1,
      '2xl:': 1,
      'max-w-screen-2xl': 1,
      rounded: 2,
      'shadow-sm': 1,
      'text-xl': 1,
      'bg-blue-500': 1,
      'text-card-foreground': 1,
      'rounded-t-lg': 1,
      'rounded-xs': 1,
    })
    expect(counts(moved)).toEqual({ 'md:': 1, 'xl:': 1 })
    expect(lost.filter((c) => !c.bridge).map((c) => c.name)).toEqual(['bg-blue-500'])
  })

  test('a conditional class template keeps its bare words', () => {
    const { lost } = scan({
      'a.tsx': 'const base = `flex p-2 ${open && "shadow"} ${open ? "rounded" : ""}`\n',
    })
    expect(lost.map((c) => c.name).toSorted()).toEqual(['rounded', 'shadow'])
  })

  test('an app that imports the bridge keeps only what it does not restore', () => {
    const { lost } = scan({ 'a.tsx': APP, 'a.css': "@import 'basalt-ui/bridge.css';\n" })
    expect(lost.map((c) => c.name)).toEqual(['bg-blue-500'])
  })

  test('a custom property outside @theme is no theme key', () => {
    const { lost } = scan({
      'a.css': ':root {\n  --radius: 8px;\n}\n@theme inline {\n  --shadow-sm: none;\n}\n',
      'a.tsx': 'export const c = "rounded border shadow-sm"\n',
    })
    expect(lost.map((c) => c.name)).toEqual(['rounded'])
  })

  test("a name the app's own theme declares emits, and @apply is read", () => {
    const { lost, moved } = scan({
      'a.css':
        '@theme {\n  --breakpoint-md: 48rem;\n  --radius-lg: 8px;\n}\n.x {\n  @apply rounded-lg md:flex rounded-xl;\n}\n',
    })
    expect(lost).toEqual([{ name: 'rounded-xl', count: 1, at: ['a.css:6'], bridge: true }])
    expect(moved).toEqual([])
  })
})
