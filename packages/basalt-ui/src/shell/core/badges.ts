/**
 * `NavBadge` rollup: the one place a section header, a collapsed rail row, a section slot and the More slot
 * learn what their subtree carries (concept section 1 row "Nav badges").
 *
 * A badge is a count, a dot or nothing. It is neutral unless `attention: true`, which maps to ONE
 * fixed warn color, or a dot says its own `tone`: attention never escalates with how many badges carry it. Two attention badges
 * lit at once is a "never" (concept section 8, rung 8): attention that marks two places marks none,
 * so the projector raises a dev assertion once.
 */
import type { BadgeMap, DotTone, NavBadge } from './types'

/** The colors a badge's dot has. `warn` is the attention color; `bad` only a dot's own tone gives. */
export type BadgeTone = 'neutral' | DotTone

/** Lit: a dot, or a count above zero. `count: 0` renders nothing and rolls up as nothing. */
export function isLit(badge: NavBadge | null | undefined): badge is NavBadge {
  if (badge === null || badge === undefined) return false
  return 'dot' in badge ? badge.dot === true : badge.count > 0
}

export function badgeTone(badge: NavBadge | null | undefined): BadgeTone {
  if (!isLit(badge)) return 'neutral'
  return badge.tone ?? (badge.attention === true ? 'warn' : 'neutral')
}

/**
 * Folds badges into one: the sum of the lit counts, else a dot when only dots are lit, else `null`.
 * `attention` is set when any lit badge carries it, so the rollup shows the one warn color. A dot
 * keeps a `label` only when every lit dot carries that same one: two meanings have no one word.
 * The rollup carries the worst `tone` (`bad` over `warn`), on a count too, so the collapsed rail's
 * dot keeps it.
 */
export function rollupBadges(badges: Iterable<NavBadge | null | undefined>): NavBadge | null {
  let count = 0
  const dots = new Set<Extract<NavBadge, { dot: true }>['label']>()
  let attention = false
  let tone: DotTone | undefined
  for (const badge of badges) {
    if (!isLit(badge)) continue
    if (badge.attention === true) attention = true
    if (badge.tone !== undefined && tone !== 'bad') tone = badge.tone
    if ('dot' in badge) dots.add(badge.label)
    else count += badge.count
  }
  const tint = { ...(attention && { attention: true }), ...(tone !== undefined && { tone }) }
  if (count > 0) return { count, ...tint }
  if (dots.size === 0) return null
  const [label] = dots
  const words = dots.size === 1 && label !== undefined ? { label } : {}
  return { dot: true, ...words, ...tint }
}

/** Ids whose badge is lit with `attention: true`, in map order. More than one is the "never". */
export function litAttentionIds(badges: BadgeMap | undefined): string[] {
  if (badges === undefined) return []
  return Object.entries(badges)
    .filter(([, badge]) => isLit(badge) && badge.attention === true)
    .map(([id]) => id)
}

/**
 * A dev-only assertion that raises once per returned function and is silent in production. One per
 * mounted shell, so a re-render never repeats it. `message` builds the text from the call's
 * arguments, so the warning can name what tripped it.
 *
 * A deliberate sibling of `devAssertOnce` in `src/page/core/claims.ts`: the two cores may not
 * import each other (each folder's layering test), so a change to the dev gate lands in both.
 */
export function devAssertOnce<A extends unknown[]>(
  message: (...args: A) => string,
): (...args: A) => void {
  let raised = false
  return (...args) => {
    if (process.env.NODE_ENV === 'production' || raised) return
    raised = true
    // eslint-disable-next-line no-console -- dev-only diagnostic
    console.warn(message(...args))
  }
}
