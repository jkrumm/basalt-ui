/**
 * The hand-written entry points of `llms.txt`'s header: the headline symbols per subpath, in one fixed shape.
 * A leaf module, because `check-agent-doc-drift` (Check H) reads only these lines: imported from `gen-llms`
 * they cost a whole TypeScript program (10 CPU seconds a run) that the check never looks at.
 */

const ENTRY_POINTS: readonly (readonly [string, readonly string[]])[] = [
  ['basalt-ui/router', ['routerDefaults', 'defineNav', 'navTarget']],
  ['basalt-ui/data', ['createQueryClient', 'unwrap', 'liveQuery']],
  ['basalt-ui/shell', ['AppShell']],
  ['basalt-ui/page', ['Page', 'PageBar', 'Section', 'QueryState']],
  ['basalt-ui/cards', ['StatCard', 'StatGroup', 'BarList']],
  ['basalt-ui/table', ['DataTable', 'col', 'useDataTable']],
  ['basalt-ui/charts', ['CartesianChart', 'Lines', 'Bars', 'ChartCard']],
  ['basalt-ui/vite', ['basalt']],
]

/** The site profile's entry points: a content site on Astro imports from these, never from the app's. */
const SITE_ENTRY_POINTS: readonly (readonly [string, readonly string[]])[] = [
  ['basalt-ui/static', ['Prose', 'SiteArticle', 'SiteHeader', 'SiteFooter']],
  ['basalt-ui/search', ['SiteSearch']],
  ['basalt-ui/astro', ['basaltAstro', 'basaltSearch', 'basaltShiki', 'ASTRO_PARTS']],
]

const lines = (points: typeof ENTRY_POINTS): string[] =>
  points.map(([spec, names]) => `# ${spec.padEnd(20)} ${names.join(', ')}`)

/** The app profile's entry-point lines, as `llms.txt` prints them. */
export const appEntryLines = (): string[] => lines(ENTRY_POINTS)

/** The site profile's entry-point lines: a content site on Astro imports from these, never from the app's. */
export const siteEntryLines = (): string[] => lines(SITE_ENTRY_POINTS)
