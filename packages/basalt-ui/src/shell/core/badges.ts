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

/** The colors a badge's dot has. `warn` is the attention color. */
export type BadgeTone = 'neutral' | DotTone

/** Lit: a dot, words, or a number above zero. `count: 0` renders nothing and rolls up as nothing. */
export function isLit(badge: NavBadge | null | undefined): badge is NavBadge {
  if (badge === null || badge === undefined) return false
  if ('dot' in badge) return badge.dot === true
  if ('live' in badge) return badge.live > 0
  return 'count' in badge ? badge.count > 0 : true
}

export function badgeTone(badge: NavBadge | null | undefined): BadgeTone {
  if (!isLit(badge)) return 'neutral'
  if (badge.tone !== undefined) return badge.tone
  if (badge.attention === true) return 'warn'
  if ('live' in badge) return 'good'
  return 'count' in badge && badge.text !== undefined ? 'new' : 'neutral'
}

/** The order a rollup keeps: the worst tone under it. */
const RANK: Record<BadgeTone, number> = { neutral: 0, good: 1, new: 2, warn: 3, bad: 4 }

/**
 * Folds badges into one. A single lit badge stands as it is. Else: the sum of the lit counts; else the
 * sum of the live counts when nothing else is lit; else a dot; else `null`. `attention` is set when any
 * lit badge carries it, so the rollup shows the one warn color. A dot or live count keeps a `label`
 * only when every lit one carries that same one: two meanings have no one word. The rollup carries
 * the worst `tone` (`bad`, `warn`, `new`, `good`), so the collapsed rail's dot keeps it.
 */
export function rollupBadges(badges: Iterable<NavBadge | null | undefined>): NavBadge | null {
  const lit = [...badges].filter(isLit)
  if (lit.length < 2) return lit[0] ?? null
  let count = 0
  let live = 0
  const words = new Set<Extract<NavBadge, { dot: true }>['label']>()
  let attention = false
  let tone: DotTone | undefined
  let allLive = true
  for (const badge of lit) {
    if (badge.attention === true) attention = true
    // Attention alone tints through `attention`; a tone is one a badge says or implies.
    const own = badge.tone ?? (badge.attention === true ? undefined : badgeTone(badge))
    if (own !== undefined && own !== 'neutral' && (tone === undefined || RANK[own] > RANK[tone])) {
      tone = own
    }
    if ('count' in badge) count += badge.count
    if ('live' in badge) live += badge.live
    else allLive = false
    if ('dot' in badge || 'live' in badge) words.add(badge.label)
    else words.add(undefined)
  }
  // Attention is the warn color: no calmer tone paints over it.
  if (attention && tone !== undefined && RANK[tone] < RANK.warn) tone = undefined
  const tint = { ...(attention && { attention: true }), ...(tone !== undefined && { tone }) }
  if (count > 0) return { count, ...tint }
  const [label] = words
  const said = words.size === 1 && label !== undefined ? { label } : {}
  return allLive ? { live, ...said, ...tint } : { dot: true, ...said, ...tint }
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
