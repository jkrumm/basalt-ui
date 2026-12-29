/**
 * `packages/basalt-ui/platforms.json` says how each component of `src/ui` and each chart kind appears
 * on each platform. This checks it against the schema beside it and the source, and writes
 * `docs/platforms.md` at the repo root from it.
 *
 * Usage: bun packages/basalt-ui/scripts/gen-platforms.ts            write the page
 *        bun packages/basalt-ui/scripts/gen-platforms.ts --check    exit 1 on a bad map or a stale page
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PKG = join(import.meta.dirname, '..')
export const PAGE = join(PKG, '../../docs/platforms.md')

const TARGETS = ['web', 'desktop', 'phoneWeb', 'swift', 'nitro'] as const

export type Part = {
  name: string
  group: string
  role: string
  states: string[]
  touch: { px: number | null; gesture?: string } | null
  targets: Record<(typeof TARGETS)[number], string>
}
export type PlatformMap = { parts: Part[] }

/** The part of JSON Schema that `platforms.schema.json` uses. */
type Schema = {
  type?: string | string[]
  enum?: string[]
  pattern?: string
  minimum?: number
  required?: string[]
  properties?: Record<string, Schema>
  additionalProperties?: false
  items?: Schema
  anyOf?: Schema[]
}

const typeOf = (value: unknown): string => {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return Number.isInteger(value) ? 'integer' : typeof value
}

export function schemaProblems(value: unknown, schema: Schema, at = '$'): string[] {
  if (schema.anyOf !== undefined) {
    const branches = schema.anyOf.map((branch) => schemaProblems(value, branch, at))
    return branches.some((found) => found.length === 0) ? [] : branches.flat()
  }
  const type = typeOf(value)
  if (schema.type !== undefined && ![schema.type].flat().includes(type))
    return [`${at}: ${type}, not ${[schema.type].flat().join(' or ')}`]
  if (schema.enum !== undefined && !schema.enum.includes(value as string))
    return [`${at}: unknown value ${JSON.stringify(value)}`]
  if (typeof value === 'string' && schema.pattern !== undefined)
    return new RegExp(schema.pattern).test(value)
      ? []
      : [`${at}: unknown value ${JSON.stringify(value)}`]
  if (typeof value === 'number' && value < (schema.minimum ?? value))
    return [`${at}: below ${schema.minimum}`]
  if (Array.isArray(value))
    return value.flatMap((item, i) => schemaProblems(item, schema.items ?? {}, `${at}[${i}]`))
  if (type !== 'object') return []
  const record = value as Record<string, unknown>
  const known = schema.properties ?? {}
  return [
    ...(schema.required ?? []).filter((key) => !(key in record)).map((key) => `${at}: no ${key}`),
    ...Object.entries(record).flatMap(([key, item]) => {
      const property = known[key]
      if (property !== undefined) return schemaProblems(item, property, `${at}.${key}`)
      return schema.additionalProperties === false ? [`${at}: unknown key ${key}`] : []
    }),
  ]
}

/** `src/ui/<module>.tsx`, tests left out. */
export function uiModules(): string[] {
  return readdirSync(join(PKG, 'src/ui'))
    .filter((file) => file.endsWith('.tsx') && !/\.(test|guard)\.tsx$/.test(file))
    .map((file) => file.slice(0, -'.tsx'.length))
}

/** The rung and the card that the kinds are drawn with, not kinds of their own. */
const NOT_A_KIND = new Set(['CartesianChart', 'ChartCard'])

/** The components `basalt-ui/charts` exports from its parts and sparks, in kebab case. */
export function chartKinds(): string[] {
  const index = readFileSync(join(PKG, 'src/charts/index.ts'), 'utf8')
  const exports = index.matchAll(
    /export \{([^}]*)\} from '(?:\.\/parts|\.\.\/core\/spark)\/[a-z-]+'/g,
  )
  return [...exports]
    .flatMap(([, names = '']) => names.split(',').map((name) => name.trim()))
    .filter((name) => /^[A-Z]\w*$/.test(name) && !NOT_A_KIND.has(name))
    .map((name) => name.replace(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase())
}

export function readMap(): PlatformMap {
  return JSON.parse(readFileSync(join(PKG, 'platforms.json'), 'utf8')) as PlatformMap
}

export function platformProblems(
  map: PlatformMap,
  components: readonly string[] = [...uiModules(), ...chartKinds()],
): string[] {
  const schema = JSON.parse(readFileSync(join(PKG, 'platforms.schema.json'), 'utf8')) as Schema
  const invalid = schemaProblems(map, schema)
  if (invalid.length > 0) return invalid
  const names = map.parts.map((part) => part.name)
  return [
    ...components.filter((name) => !names.includes(name)).map((name) => `${name}: no entry`),
    ...names.filter((name) => !components.includes(name)).map((name) => `${name}: no component`),
    ...names.filter((name, i) => names.indexOf(name) !== i).map((name) => `${name}: two entries`),
  ]
}

const table = (rows: string[][]): string => {
  const [head = [], ...body] = rows
  return [head, head.map(() => '-'), ...body].map((row) => `|${row.join('|')}|`).join('\n')
}

const touchCell = (touch: Part['touch']): string => {
  if (touch === null) return ''
  return [touch.px === null ? '' : `${touch.px} px`, touch.gesture ?? ''].filter(Boolean).join(', ')
}

export function renderPage({ parts }: PlatformMap): string {
  const groups = [...new Set(parts.map((part) => part.group))].toSorted()
  const count = (target: (typeof TARGETS)[number], test: (value: string) => boolean): string =>
    String(parts.filter((part) => test(part.targets[target])).length)
  const counts = table([
    ['target', 'same', 'system', 'twin', 'web', 'none'],
    ...TARGETS.map((target) => [
      target,
      count(target, (value) => value === 'same'),
      count(target, (value) => value.startsWith('system:')),
      count(target, (value) => value.startsWith('twin:')),
      count(target, (value) => value === 'web'),
      count(target, (value) => value === 'none'),
    ]),
  ])
  const sections = groups.map((group) => {
    const rows = parts
      .filter((part) => part.group === group)
      .map((part) => [
        part.name,
        part.role,
        part.states.join(', '),
        touchCell(part.touch),
        ...TARGETS.map((target) => part.targets[target]),
      ])
    return `## ${group}\n\n${table([['component', 'role', 'states', 'touch', ...TARGETS], ...rows])}`
  })
  return `<!-- generated by packages/basalt-ui/scripts/gen-platforms.ts from platforms.json: do not edit -->
# Platforms

How each component appears on web, desktop (Tauri), a phone web view, Swift (basalt-swift) and
NitroUI (basalt-native). What each column and value means: \`packages/basalt-ui/platforms.schema.json\`.

## Count per target (${parts.length} components)

${counts}

${sections.join('\n\n')}
`
}

/** The findings of `--check`: a bad map, else a page that is not what the map renders. */
export function checkPlatforms(): string[] {
  const map = readMap()
  const problems = platformProblems(map)
  if (problems.length > 0) return problems
  return readFileSync(PAGE, 'utf8') === renderPage(map)
    ? []
    : ['docs/platforms.md is stale, run: bun packages/basalt-ui/scripts/gen-platforms.ts']
}

if (import.meta.main) {
  const check = process.argv.includes('--check')
  const problems = check ? checkPlatforms() : platformProblems(readMap())
  for (const problem of problems) console.error(`✖ gen-platforms: ${problem}`)
  if (problems.length > 0) process.exit(1)
  if (!check) writeFileSync(PAGE, renderPage(readMap()))
}
