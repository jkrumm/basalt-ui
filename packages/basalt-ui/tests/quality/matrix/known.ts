import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { EXPRESSION, PLAYGROUND } from './routes'

/** The cycle folders of the two apps: the playground's builds (`apps/playground/src/cycle`) and the expression app's. */
const CYCLE_DIRS: readonly string[] = [join(PLAYGROUND, 'src/cycle'), join(EXPRESSION, 'src/cycle')]

/**
 * Findings the matrix already reports on code this Issue does not own (shell, cards, charts, the
 * playground's 2.x pages). Each entry names one failing item of one assertion on one route and why it
 * stands; the item stays visible in the run output. Nothing is waived by assertion or route alone: a
 * failure with any item no entry covers fails the cell. In the full run an entry that matched nothing
 * fails too, so a fix removes its line instead of leaving a waiver behind.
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
 * item per entry, and in the full run an entry that matched nothing fails.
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
 * swept and its chip findings go unchecked; in the full run a listed route that no longer draws a chip over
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
    route: '/overview',
    assertion: 'ringWalk',
    // The pseudo catalog prints `Filters` as `[Ƒîļţéŕš~~~]`.
    item: /(select-trigger\] "Range"|button\[button\] "(Filters|\[Ƒîļţéŕš~+\])").*outline is clipped/,
    owner: 'controls: the range select and Filters button rings are clipped by the page bar',
  },
  {
    route: '/overview',
    assertion: 'ringWalk',
    item: /filter-set-pill\]>button\[button\] "Region: All regions".*outline is clipped by main/,
    owner:
      'playground /overview: the page body holds a FilterSet with no `Page` gutter, so its first pill sits on the edge of main',
  },
  {
    route: '/overview',
    assertion: 'ringWalk',
    item: /svg "Requests per day, 30 day.*outline contrast 1\.8\d:1/,
    owner: 'charts: focusable plot ring contrast (as /charts)',
  },
  {
    route: '/scenarios/mdx',
    assertion: 'axe',
    item: /^color-contrast \(serious\)|^\.text_/,
    owner: 'provider: the fallback text contrast the mdx scenario renders (not owned here)',
  },
  // The three entries below were hidden while the playground mounted the 2.x provider: under it the
  // route threw in the matrix's Bun bundle (an uncompiled .mdx) and the cells graded the error shell.
  {
    route: '/scenarios/mdx',
    assertion: 'ringWalk',
    item: /div\[prose\]>div\[tabs\]>div\[tabs-list\]>button\[tabs-trigger\] "bun".*outline is clipped by div/,
    owner:
      'ui/tabs: the tab list scrolls sideways, so its overflow clips the trigger ring (as /overview)',
  },
  {
    route: '/scenarios/mdx',
    assertion: 'forcedColors',
    item: /\[code-block\] div \d+x\d+/,
    owner: 'content: the CodeBlock frame has no border or outline under forced-colors',
  },
  // The three pseudo-locale label overlaps the app-string lengthening found (reach-i18n-guards): a chart
  // label placed without the inset y tick labels as obstacles.
  {
    route: '/recipes/threshold-recolor',
    assertion: 'labelOverlap',
    item: /"\[Àļéŕţ~~\]" x "2\.\d/,
    owner: 'charts: a reference label moved to the plot start covers the inset y tick labels',
  },
  {
    route: '/recipes/chart-series',
    assertion: 'labelOverlap',
    item: /"\[Àļéŕţ~~\]" x "2\.\d/,
    owner: 'charts: a reference label moved to the plot start covers the inset y tick labels',
  },
  {
    route: '/charts',
    assertion: 'labelOverlap',
    item: /"High 84\.5 kg" x "84|"\[Ţàŕĝéţ[^"]*" x "\d+/,
    owner: 'charts: an extremes or reference label covers the inset y tick labels',
  },
  // A fourth, on a reference page master added: the longer series end label reaches the reference line's.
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
  {
    route: '/overview',
    assertion: 'ringWalk',
    item: /button "More information": no focus outline/,
    owner: 'cards: info button has no focus ring',
  },
  {
    route: '*',
    assertion: 'ringWalk',
    item: /shell-rail-toggle.*outline is clipped by div/,
    owner: 'shell: brand zone clips the rail toggle ring',
  },
  {
    route: '/charts',
    assertion: 'axe',
    item: /^color-contrast \(serious\)/,
    owner: 'charts: legend label contrast (light)',
  },
  {
    route: '/charts',
    assertion: 'ringWalk',
    item: /svg ".*outline contrast 1\.74:1/,
    owner: 'charts: focusable plot ring contrast',
  },
  // /kit/tree is the tree proof (Issue 3826). The matrix bundles with Bun.build, whose CSS lowering turns
  // `color-mix(in srgb, var(--basalt-ink) n%, transparent)` into `var(--basalt-ink)`: `--basalt-selected`
  // paints opaque ink, so a count badge's muted ink reads 1.93:1 here and 5.92:1 or more on the real tint.
  {
    route: '/kit/tree',
    assertion: 'axe',
    item: /^color-contrast \(serious\)/,
    owner:
      'matrix: build-app.ts bundles CSS with Bun.build, which lowers the transparent color-mix tokens (selected, hairline, scrim) to opaque ink',
  },
  {
    route: '/kit/tree',
    assertion: 'ringWalk',
    item: /tfoot\[table-footer\]>tr\[table-row\]>td\[table-cell\]>button\[pressable\] ".*outline is clipped by div/,
    owner:
      'table: a footer sum button sits flush at the bottom of the body scrollport, which clips its ring',
  },
  // /table is the v3 DataTable exemplar (v3-table-t5-exemplar); its other findings are fixed in src/table.
  {
    route: '/table',
    assertion: 'ringWalk',
    item: /td\[table-cell\]>span\[table-select-cell\]>div\[select\]>button\[select-trigger\] ".*outline is clipped by div/,
    owner:
      'table: the inline select in a cell sits flush in the scrollport, which clips its ring; the 390 walk reaches it now that the page bar folds its filters into one Filters button (fewer stops before the table)',
  },
]

export interface Classified {
  /** Failure texts with at least one item no entry covers (or no item at all). */
  unexpected: string[]
  /** Entries that covered an item of this cell. */
  matched: KnownFinding[]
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
    const covers = items.map((item) =>
      known.find(
        (k) =>
          (k.route === '*' || k.route === route) && k.assertion === assertion && k.item.test(item),
      ),
    )
    if (items.length === 0 || covers.some((k) => k === undefined)) {
      unexpected.push(failure)
      continue
    }
    for (const k of covers) if (k !== undefined) matched.push(k)
  }
  return { unexpected, matched }
}
