import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { EXPRESSION, PLAYGROUND } from './routes'

/** The cycle folders of the two apps: the playground's builds (`apps/playground/src/cycle`) and the expression app's. */
const CYCLE_DIRS: readonly string[] = [join(PLAYGROUND, 'src/cycle'), join(EXPRESSION, 'src/cycle')]

/**
 * Findings the matrix already reports on code this Issue does not own (shell, cards, charts, the
 * playground's 2.x pages). Each entry names one failing item of one assertion on one route and why it
 * stands; the item stays visible in the run output. Nothing is waived by assertion or route alone: a
 * failure with any item no entry covers fails the cell. In a whole run (and the full one) an entry that
 * matched nothing fails too, so a fix removes its line instead of leaving a waiver behind.
 * So a waiver has to match in a whole run's cells: a finding only `full` sees cannot be waived.
 */
export interface KnownFinding {
  /** Route path, or `*` for every route. */
  route: string
  assertion: string
  /** Matches one item line of the failure message. */
  item: RegExp
  /** Where the fix lives. */
  owner: string
}

/**
 * A cycle's waivers live in its own folder, `apps/<app>/src/cycle/<cycle>/known.ts` (the playground's or the expression app's), so a cycle PR
 * never touches this package (docs/v3/CYCLES.md step 2). The file exports `known`, an array of
 * `KnownFinding` shaped objects; the cycle code imports published entry points only, so it declares
 * the shape inline and this loader checks it. The matrix applies the same rules to these entries: one
 * item per entry, and in a whole or full run an entry that matched nothing fails.
 */
type CycleModule = { file: string; mod: { known?: unknown; knownChips?: unknown } }

/** The `known.ts` of every cycle folder under `dirs`, in name order within each directory. */
async function cycleModules(dirs: string | readonly string[]): Promise<CycleModule[]> {
  const found: CycleModule[] = []
  for (const dir of typeof dirs === 'string' ? [dirs] : dirs) {
    if (!existsSync(dir)) continue
    for (const cycle of readdirSync(dir, { withFileTypes: true }).toSorted((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const file = join(dir, cycle.name, 'known.ts')
      if (!cycle.isDirectory() || !existsSync(file)) continue
      found.push({ file, mod: (await import(file)) as CycleModule['mod'] })
    }
  }
  return found
}

export async function loadCycleKnown(
  dir: string | readonly string[] = CYCLE_DIRS,
): Promise<KnownFinding[]> {
  const entries: KnownFinding[] = []
  for (const { file, mod } of await cycleModules(dir)) {
    // A cycle that only waives chips (`knownChips`) has no findings to list.
    if (mod.known === undefined && mod.knownChips !== undefined) continue
    if (!Array.isArray(mod.known))
      throw new Error(`matrix: ${file} must export \`known\` as an array`)
    for (const entry of mod.known as Partial<KnownFinding>[]) {
      const { route, assertion, item, owner } = entry
      const ok =
        typeof route === 'string' &&
        typeof assertion === 'string' &&
        item instanceof RegExp &&
        typeof owner === 'string'
      if (!ok) throw new Error(`matrix: ${file} has an entry that is not a KnownFinding`)
      entries.push({ route, assertion, item, owner })
    }
  }
  return entries
}

/**
 * Routes of a cycle's builds where the kit's hover chip still covers a tick label that stays painted (the
 * hover guard, `hover-shift.ts`), waived the way a cycle waives `known`: the optional `knownChips` export
 * of `apps/<app>/src/cycle/<cycle>/known.ts`, an array of route paths. A route listed here is still
 * swept and its chip findings go unchecked; in a whole or full run a listed route that no longer draws a chip over
 * a tick fails, so the fix row removes its line. A page not listed fails on a chip.
 */
export async function loadCycleChips(
  dir: string | readonly string[] = CYCLE_DIRS,
): Promise<string[]> {
  const routes: string[] = []
  for (const { file, mod } of await cycleModules(dir)) {
    if (mod.knownChips === undefined) continue
    const list = mod.knownChips
    if (!Array.isArray(list) || !list.every((r) => typeof r === 'string' && r.startsWith('/')))
      throw new Error(`matrix: ${file} must export \`knownChips\` as an array of route paths`)
    routes.push(...(list as string[]))
  }
  return routes
}

export const KNOWN_CHIPS: readonly string[] = await loadCycleChips()

export const KNOWN: readonly KnownFinding[] = [
  ...(await loadCycleKnown()),
  {
    route: '/kit/forms/choices',
    assertion: 'ringWalk',
    // The pseudo catalog widens the matrix past its card at 390, so its last column's toggles scroll under the edge.
    // `div[field]` is the wrapper that keeps a box out of the form field around the matrix.
    item: /(th\[table-head\]>span>(div\[field\]>)?button\[checkbox\] "\[Ĝûéšţ~+\] for every row"|td\[table-cell\]>(div\[field\]>)?button\[checkbox\] ""): outline is clipped by main/,
    owner:
      'forms: the checkbox matrix scrolls sideways under the pseudo-locale and clips the last column rings',
  },
  {
    route: '/scenarios/mdx',
    assertion: 'forcedColors',
    item: /\[code-block\] div \d+x\d+/,
    owner: 'content: the CodeBlock frame has no border or outline under forced-colors',
  },
  // A pseudo-locale label overlap the app-string lengthening found (reach-i18n-guards): the longer series
  // end label reaches the reference line's.
  {
    route: '/kit/reach/energy',
    assertion: 'labelOverlap',
    item: /"\[Þŕîçé~~\]" x "\[ñôŵ~~\]/,
    owner: 'charts: a series end label is placed without the reference line labels as obstacles',
  },
  // /kit/content is the tour's content stop: an authored article in ArticleLayout with its TOC rail.
  {
    route: '/kit/content',
    assertion: 'forcedColors',
    item: /\[code-block\] div \d+x\d+/,
    owner:
      'content: the CodeBlock frame has no border or outline under forced-colors (as /scenarios/mdx)',
  },
]

export interface Classified {
  /** Failure texts with at least one item no entry covers (or no item at all). */
  unexpected: string[]
  /** Entries that covered an item of this cell. */
  matched: KnownFinding[]
}

/**
 * What a whole run prints when it ends: every waiver it holds and those that covered something.
 * `scripts/check-matrix-shards.ts` fails the run for one that no shard matched.
 */
export function waiverLine(
  matched: ReadonlySet<KnownFinding>,
  matchedChips: ReadonlySet<string>,
  known: readonly KnownFinding[] = KNOWN,
  chips: readonly string[] = KNOWN_CHIPS,
): string {
  const name = (k: KnownFinding): string => `${k.route} ${k.assertion} ${String(k.item)}`
  return `matrix-waivers ${JSON.stringify({
    declared: [...known.map(name), ...chips.map((route) => `chip ${route}`)],
    matched: [
      ...known.filter((k) => matched.has(k)).map(name),
      ...chips.filter((route) => matchedChips.has(route)).map((route) => `chip ${route}`),
    ],
  })}`
}

/** Items of a failure message: the lines indented by exactly two spaces. */
function itemsOf(message: string): string[] {
  return message
    .split('\n')
    .filter((line) => /^ {2}\S/.test(line))
    .map((line) => line.trim().replace(/"$/, ''))
}

export function classify(
  route: string,
  failures: readonly string[],
  known: readonly KnownFinding[] = KNOWN,
): Classified {
  const unexpected: string[] = []
  const matched: KnownFinding[] = []
  for (const failure of failures) {
    const assertion = failure.slice(0, failure.indexOf(':'))
    const items = itemsOf(failure)
    // Every entry that covers an item matched it: crediting the first alone would call the second stale.
    const covers = items.map((item) =>
      known.filter(
        (k) =>
          (k.route === '*' || k.route === route) && k.assertion === assertion && k.item.test(item),
      ),
    )
    if (items.length === 0 || covers.some((k) => k.length === 0)) {
      unexpected.push(failure)
      continue
    }
    matched.push(...covers.flat())
  }
  return { unexpected, matched }
}
