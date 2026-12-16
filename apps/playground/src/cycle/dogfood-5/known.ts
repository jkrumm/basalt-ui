/**
 * Quality-matrix waivers of /cycle/dogfood-5, the console Overview slice (docs/v3/cycles/dogfood-5.md;
 * docs/v3/CYCLES.md step 2). The matrix reads `known` from every `cycle/<cycle>/known.ts`. Each entry
 * is a finding of a kit part the slice composes, owned by the fix row that removes it. The full run
 * fails an entry that matched nothing.
 */
interface KnownFinding {
  route: string
  assertion: string
  item: RegExp
  owner: string
}

export const known: readonly KnownFinding[] = [
  {
    route: '/cards',
    assertion: 'focusNotObscured',
    item: /a\[stat-target\] "Shipped": covered at/,
    owner:
      'decision_01a27e16: a StatCard grows when its delta chip wraps (f2c02757b), and its chart box then sits over the stretched target centre; the owner kept the growth and waived this centre check',
  },
]
