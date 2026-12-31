/**
 * The breadcrumb trail as data: pure, no router, no React. The shell feeds it the flattened nav, the
 * active item, the pathname, the matched routes that carry a `staticData.title` and the page's own
 * claim (its `PageBar` `title` and `parent`, one or a list); the header part draws the result.
 *
 * Order: the nav section (text: a section is no route), the active item's ancestors in the nav's
 * children tree, then every strict path prefix of the pathname that a nav item or a matched route
 * names, shallowest first, then the page's parents in their order, then the leaf. An ancestor is a
 * link; the leaf is the page on screen and is not. A label already in the trail is not repeated, and
 * a parent whose path an ancestor already links to takes that ancestor's place: the page names its
 * own way up. The parents stay together, where the first ancestor they stand for was. The leaf is the page's `title` when it
 * claimed one (a record route ends on its record's name), else the nav label. A compact screen keeps
 * every ancestor and the leaf and drops the section, which is no link; where the strip is too narrow
 * for that, `foldCrumbs` says what it draws.
 *
 * A claim with `parentOnly` says the page's parents are the whole way up: no section, no nav ancestor
 * and no path prefix is drawn before them (a record reached from somewhere its address does not show).
 */
import type { NavTarget } from '../../core/ports'

/** A nav item as the trail reads it: the router's `FlatNavEntry` fits, structurally. */
export type CrumbNavItem = {
  readonly id: string
  readonly label: string
  readonly link: { readonly to: string; readonly params?: unknown }
}

export type CrumbNavEntry = {
  readonly item: CrumbNavItem
  readonly ancestors: readonly CrumbNavItem[]
  readonly section: string | undefined
}

/** A matched route that names itself: its concrete pathname and its `staticData.title`. */
export type CrumbRoute = { readonly pathname: string; readonly title: string }

type CrumbParent = { readonly label: string; readonly href: string | NavTarget }

/** What the page claimed through its `PageBar`. */
export type CrumbClaim = {
  readonly title: string
  /** Nearest last. */
  readonly parent?: CrumbParent | readonly CrumbParent[] | undefined
  /** `parent` is the whole way up: the nav and the address add nothing before it. */
  readonly parentOnly?: boolean | undefined
}

export type CrumbAncestor =
  | { readonly kind: 'nav'; readonly label: string; readonly item: CrumbNavItem }
  | { readonly kind: 'href'; readonly label: string; readonly href: string | NavTarget }

export type CrumbTrail = {
  readonly section: string | undefined
  readonly ancestors: readonly CrumbAncestor[]
  readonly leaf: string | undefined
}

export type CrumbInput = {
  readonly entries: readonly CrumbNavEntry[]
  readonly activeId: string | undefined
  /** The pathname, each segment decoded (`decodePath`), as every path here is compared. */
  readonly pathname: string
  /** The decoded path a nav item links to against the pathname (`navItemPath`): the router's matcher. */
  readonly pathOf: (item: CrumbNavItem) => string | undefined
  readonly routes: readonly CrumbRoute[]
  readonly claim: CrumbClaim | undefined
  /** The leaf without a claim: the nav label, or `Not found`. */
  readonly fallbackLabel: string | undefined
  readonly compact: boolean
  /** No route matched: the trail is the leaf alone. */
  readonly missing: boolean
  /** The path a `NavTarget` parent opens (the router builds it), so it can take a nav ancestor's place. */
  readonly targetPath?: (target: NavTarget) => string | undefined
}

const segmentsOf = (path: string): string[] => path.split('/').filter(Boolean)

const normalize = (path: string): string => `/${segmentsOf(path).join('/')}`

/** Each segment decoded, as `input.pathname` is: a built href comes back encoded. */
function decodePathname(path: string): string {
  return segmentsOf(path)
    .map((seg) => {
      try {
        return decodeURIComponent(seg)
      } catch {
        return seg
      }
    })
    .join('/')
}

/** The room a title longer than this keeps beside its path, in px; a shorter one keeps its own line. */
export const CRUMB_LEAF_ROOM = 160

/** The compact trail's measured widths, in px: each ancestor's whole label, one separator, the leaf on one line. */
export type CrumbWidths = {
  readonly ancestors: readonly number[]
  readonly separator: number
  readonly gap: number
  readonly leaf: number
}

/**
 * What a compact trail draws in `available` px: the ancestors from `from` on, each whole, the far
 * ones folded first. `back` when not even the nearest fits: it is then a back chevron.
 */
export function foldCrumbs(
  widths: CrumbWidths,
  available: number,
): { readonly from: number; readonly back: boolean } {
  const count = widths.ancestors.length
  let need = Math.min(widths.leaf, CRUMB_LEAF_ROOM)
  let from = count
  // Nearest first: each ancestor adds its label, one separator and two gaps.
  while (from > 0) {
    need += widths.ancestors[from - 1]! + widths.separator + 2 * widths.gap
    if (need > available) break
    from -= 1
  }
  if (count === 0 || from < count) return { from, back: false }
  return { from: count - 1, back: true }
}

export function buildCrumbs(input: CrumbInput): CrumbTrail {
  const leaf = input.missing ? input.fallbackLabel : (input.claim?.title ?? input.fallbackLabel)
  if (input.missing) return { section: undefined, ancestors: [], leaf }

  const active = input.entries.find((entry) => entry.item.id === input.activeId)
  const ancestors: CrumbAncestor[] = []
  // The path each ancestor links to, where it is known: a `NavTarget`'s is the router's to build.
  const paths: (string | undefined)[] = []
  const hrefPath = (href: string | NavTarget): string | undefined => {
    const text = typeof href === 'string' ? href : input.targetPath?.(href)
    return text === undefined ? undefined : normalize(decodePathname(text.split(/[?#]/)[0]!))
  }
  const pathOf = (crumb: CrumbAncestor): string | undefined =>
    crumb.kind === 'nav' ? input.pathOf(crumb.item) : hrefPath(crumb.href)
  const push = (crumb: CrumbAncestor): void => {
    if (crumb.label === leaf || ancestors.some((a) => a.label === crumb.label)) return
    ancestors.push(crumb)
    paths.push(pathOf(crumb))
  }

  const own = input.claim?.parentOnly === true
  for (const item of own ? [] : (active?.ancestors ?? [])) {
    push({ kind: 'nav', label: item.label, item })
  }

  const path = own ? [] : segmentsOf(input.pathname)
  for (let depth = 1; depth < path.length; depth += 1) {
    const prefix = `/${path.slice(0, depth).join('/')}`
    const navHit = input.entries.find((entry) => input.pathOf(entry.item) === prefix)
    if (navHit !== undefined) {
      push({ kind: 'nav', label: navHit.item.label, item: navHit.item })
      continue
    }
    const route = input.routes.find((r) => normalize(r.pathname) === prefix)
    // The prefix is decoded for comparison; the link encodes each segment again, so a `?` or `#` in
    // one stays part of the path.
    const href = `/${path.slice(0, depth).map(encodeURIComponent).join('/')}`
    if (route !== undefined) push({ kind: 'href', label: route.title, href })
  }

  // The page's parents are drawn in their order, together. An ancestor already in the trail at a
  // parent's path gives way to it; one with its label stands in for it.
  const parents = [input.claim?.parent ?? []].flat()
  const run: CrumbAncestor[] = []
  const taken = new Set<number>()
  parents.forEach((parent, i) => {
    const crumb: CrumbAncestor = { kind: 'href', label: parent.label, href: parent.href }
    const path = pathOf(crumb)
    const at = paths.findIndex((p, n) => !taken.has(n) && p !== undefined && p === path)
    if (at !== -1) {
      taken.add(at)
      run.push(crumb)
      return
    }
    const named = ancestors.findIndex((a, n) => !taken.has(n) && a.label === crumb.label)
    if (named !== -1) {
      taken.add(named)
      run.push(ancestors[named]!)
      return
    }
    // The nearest parent named as the page is the page itself.
    if (i === parents.length - 1 && crumb.label === leaf) return
    run.push(crumb)
  })
  const start = taken.size === 0 ? ancestors.length : Math.min(...taken)
  const trail = [
    ...ancestors.slice(0, start),
    ...run,
    ...ancestors.filter((_, n) => n > start && !taken.has(n)),
  ]

  // A section with no label (a nav of one unnamed section) is no part of the trail.
  const section = own || input.compact ? undefined : active?.section || undefined
  return { section, ancestors: trail, leaf }
}
