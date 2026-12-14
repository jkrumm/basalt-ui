import type { SiteNavGroup } from './site-nav'
import type { SiteLink } from './types'

/** One page of a docs collection, as the route maps it from an entry. */
export type DocsNavPage = {
  /** The page's address, written as the route passes the current one. */
  href: string
  title: string
  /** The heading it sits under in the sidebar. */
  group: string
  /** Its place inside the group, lowest first. */
  order: number
}

/**
 * A docs collection as its sidebar and pager: `groups` is the `groups` of `SiteNav`, one titled group per
 * distinct `group`, in the order of the first page that names it, its links sorted by `order` and the
 * current page marked. `prev` and `next` are the neighbours of the current page in that reading order,
 * across groups, for `SitePager`; each is absent at its end, and both for an address no page has.
 *
 * @useWhen docs pages built from `SiteArticle` need sidebar groups and previous and next links from one collection
 * @neverWhen the series is one flat list you already hold in order (map it onto `SiteNav` yourself)
 * @instead SiteNav
 *
 * @example
 * const { groups, prev, next } = siteDocsNav(pages, '/docs/setup/')
 */
export function siteDocsNav(
  pages: readonly DocsNavPage[],
  currentHref: string,
): { groups: SiteNavGroup[]; prev?: SiteLink; next?: SiteLink } {
  const byGroup = new Map<string, DocsNavPage[]>()
  for (const page of pages) {
    const members = byGroup.get(page.group)
    if (members === undefined) byGroup.set(page.group, [page])
    else members.push(page)
  }
  const sorted = [...byGroup].map(
    ([title, members]) => [title, members.toSorted((a, b) => a.order - b.order)] as const,
  )
  const reading = sorted.flatMap(([, members]) => members)
  const at = reading.findIndex((page) => page.href === currentHref)
  const link = ({ href, title }: DocsNavPage): SiteLink => ({ href, label: title })
  const prev = at > 0 ? reading[at - 1] : undefined
  const next = at === -1 ? undefined : reading[at + 1]
  return {
    groups: sorted.map(([title, members]) => ({
      title,
      links: members.map((page) => ({ ...link(page), current: page.href === currentHref })),
    })),
    ...(prev !== undefined && { prev: link(prev) }),
    ...(next !== undefined && { next: link(next) }),
  }
}
