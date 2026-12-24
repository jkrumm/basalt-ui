/**
 * The package's own docs/ as data for `basalt-ui docs` and `basalt-ui parts`: each file's frontmatter
 * read once, the part docs (a `name` and a `use when`) projected, and the lookup that names one doc.
 * Node built-ins only, and it reads the installed package, where scripts/ does not ship: the
 * frontmatter reading mirrors scripts/gen-parts.ts parseFrontmatter rather than importing it.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const RECIPES = 'recipes'

/** The `key: value` lines of a leading `---` block; empty when the text has no frontmatter. */
export function parseFrontmatter(text: string): Map<string, string> {
  const front = new Map<string, string>()
  const lines = text.split('\n')
  if (lines[0] !== '---') return front
  const close = lines.indexOf('---', 1)
  if (close === -1) return front
  for (const line of lines.slice(1, close)) {
    const m = /^([a-z][a-z -]*?)\s*:\s*(.*)$/.exec(line)
    if (m) front.set(m[1]!, unquote(m[2]!.trim()))
  }
  return front
}

/** A single-quoted YAML scalar with its `''` escapes read back; any other value as written. */
function unquote(value: string): string {
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'")
  }
  return value
}

/** A flow list `[a, b]` (the `peers:` and `slots:` form) as its items; `[]` and an absent key are none. */
export function flowList(value: string | undefined): string[] {
  if (value === undefined) return []
  const inner = value.startsWith('[') && value.endsWith(']') ? value.slice(1, -1) : value
  return inner
    .split(',')
    .map((item) => unquote(item.trim()))
    .filter((item) => item.length > 0)
}

const nonEmpty = (value: string | undefined): string | undefined =>
  value === undefined || value === '' ? undefined : value

export type DocFile = {
  /** The frontmatter `name`, or undefined when the doc declares none. */
  name: string | undefined
  /** The file stem: `stat-card` for docs/stat-card.md. */
  stem: string
  /** The path from the package root: `docs/stat-card.md` or `docs/recipes/add-page.md`. */
  doc: string
  recipe: boolean
  text: string
  front: Map<string, string>
}

export type PartDoc = {
  name: string
  useWhen: string
  neverWhen: string | null
  instead: string[]
  /** The module specifier from `subpath`, or null when the doc names none. */
  import: string | null
  doc: string
}

function markdownIn(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .toSorted()
}

/** Every top-level doc, then every recipe, each read once. */
export function readDocs(pkgRoot: string): DocFile[] {
  const docsDir = join(pkgRoot, 'docs')
  const files = [
    ...markdownIn(docsDir).map((file) => ({
      abs: join(docsDir, file),
      rel: `docs/${file}`,
      recipe: false,
    })),
    ...markdownIn(join(docsDir, RECIPES)).map((file) => ({
      abs: join(docsDir, RECIPES, file),
      rel: `docs/${RECIPES}/${file}`,
      recipe: true,
    })),
  ]
  return files.map(({ abs, rel, recipe }) => {
    const text = readFileSync(abs, 'utf8')
    const front = parseFrontmatter(text)
    return {
      name: nonEmpty(front.get('name')),
      stem: basename(rel, '.md'),
      doc: rel,
      recipe,
      text,
      front,
    }
  })
}

const byName = (a: { name: string }, b: { name: string }): number =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0

/** The part docs: top-level docs whose frontmatter has a `name` and a `use when`, sorted by name. */
export function partDocs(docs: readonly DocFile[]): PartDoc[] {
  const parts: PartDoc[] = []
  for (const doc of docs) {
    const useWhen = nonEmpty(doc.front.get('use when'))
    if (doc.recipe || doc.name === undefined || useWhen === undefined) continue
    parts.push({
      name: doc.name,
      useWhen,
      neverWhen: nonEmpty(doc.front.get('never when')) ?? null,
      instead: flowList(doc.front.get('instead')),
      import: nonEmpty(doc.front.get('subpath')) ?? null,
      doc: doc.doc,
    })
  }
  return parts.toSorted(byName)
}

/** A query that names a path rather than a doc: a backslash, a `..`, or a `/` outside `recipes/<stem>`. */
export function isPathQuery(query: string): boolean {
  if (query.includes('\\') || query.includes('..')) return true
  return query.includes('/') && !/^recipes\/[^/]+$/.test(query)
}

/**
 * The one doc a query names. `recipes/<stem>` looks at recipes only, by stem. Otherwise the frontmatter
 * name is tried before the file stem, and an exact match before a case-insensitive one; last, the
 * `### `Name`` heading of a part that shares its module's doc.
 */
export function findDoc(docs: readonly DocFile[], query: string): DocFile | undefined {
  const recipe = query.startsWith(`${RECIPES}/`)
  const key = recipe ? query.slice(RECIPES.length + 1) : query
  const lower = key.toLowerCase()
  const scope = recipe ? docs.filter((doc) => doc.recipe) : docs
  const tiers: ((doc: DocFile) => boolean)[] = recipe
    ? [(doc) => doc.stem === key, (doc) => doc.stem.toLowerCase() === lower]
    : [
        (doc) => doc.name === key,
        (doc) => doc.name?.toLowerCase() === lower,
        (doc) => doc.stem === key,
        (doc) => doc.stem.toLowerCase() === lower,
        // a part that shares its module's doc (DateRangePicker in date-picker.md) has its own `### `Name`` heading
        (doc) => !doc.recipe && doc.text.includes(`\n### \`${key}\`\n`),
      ]
  for (const matches of tiers) {
    const hit = scope.find(matches)
    if (hit !== undefined) return hit
  }
  return undefined
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        row[j]! + 1,
        next[j - 1]! + 1,
        row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    row = next
  }
  return row[b.length]!
}

/** Up to `limit` names a query may have meant: close by edits, or containing it. */
export function nearNames(docs: readonly DocFile[], query: string, limit = 5): string[] {
  const q = query.toLowerCase()
  const labels = [
    ...new Set(docs.map((doc) => doc.name ?? (doc.recipe ? `${RECIPES}/${doc.stem}` : doc.stem))),
  ]
  return labels
    .map((label) => ({ label, d: distance(q, label.toLowerCase()) }))
    .filter(
      ({ label, d }) =>
        d <= Math.max(2, Math.floor(label.length / 3)) || label.toLowerCase().includes(q),
    )
    .toSorted((a, b) => a.d - b.d || byName({ name: a.label }, { name: b.label }))
    .slice(0, limit)
    .map(({ label }) => label)
}
