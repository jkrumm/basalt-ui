/**
 * One override per rule body: overrides that differ only in `files` become one, so a manifest with
 * many alike roots does not repeat a preset's whole rule table per root. Order decides in both oxlint
 * and stylelint (a later override wins), so a block moves up into an earlier one only past blocks
 * that cannot change what its files report: they match none of its files, or set nothing it sets
 * differently.
 */
type Override = { files: string[] }

/** The folder (or file) a glob is confined to: its leading segments without a wildcard. */
function literalPrefix(glob: string): string {
  // A glob with no slash matches a basename at any depth.
  if (!glob.includes('/')) return ''
  const segments = glob.replace(/^\.\//, '').split('/')
  const wild = segments.findIndex((segment) => /[*?[\]{}!]/.test(segment))
  return (wild === -1 ? segments : segments.slice(0, wild)).join('/')
}

const holds = (outer: string, inner: string): boolean =>
  outer === '' || inner === outer || inner.startsWith(`${outer}/`)

const disjoint = (a: readonly string[], b: readonly string[]): boolean =>
  a.every((one) =>
    b.every((other) => {
      const x = literalPrefix(one)
      const y = literalPrefix(other)
      return !holds(x, y) && !holds(y, x)
    }),
  )

/** Everything but `files`, flattened to one entry per setting: a rule is a setting of its own. */
function settings(override: Override): Map<string, string> {
  const entries: [string, unknown][] = Object.entries(override)
  return new Map(
    entries
      .filter(([key]) => key !== 'files')
      .flatMap(([key, value]): [string, string][] =>
        key === 'rules'
          ? Object.entries(value as Record<string, unknown>).map(([rule, setting]) => [
              `rules/${rule}`,
              JSON.stringify(setting),
            ])
          : [[key, JSON.stringify(value)]],
      ),
  )
}

const sameBody = (a: Map<string, string>, b: Map<string, string>): boolean =>
  a.size === b.size && [...a].every(([key, value]) => b.get(key) === value)

const commute = (a: Map<string, string>, b: Map<string, string>): boolean =>
  [...a].every(([key, value]) => !b.has(key) || b.get(key) === value)

export function mergeOverrides<T extends Override>(overrides: readonly T[]): T[] {
  const merged: { override: T; body: Map<string, string> }[] = []
  for (const override of overrides) {
    const body = settings(override)
    const at = merged.findLastIndex((entry) => sameBody(entry.body, body))
    const target = merged[at]
    const movable =
      target !== undefined &&
      merged
        .slice(at + 1)
        .every(
          (between) =>
            disjoint(between.override.files, override.files) || commute(between.body, body),
        )
    if (!movable) {
      merged.push({ override, body })
      continue
    }
    const files = [...new Set([...target.override.files, ...override.files])]
    merged[at] = { override: { ...target.override, files }, body }
  }
  return merged.map((entry) => entry.override)
}
