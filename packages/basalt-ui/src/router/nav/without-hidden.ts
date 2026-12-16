/**
 * `withoutHidden`: a read nav without the items whose id is hidden. Pure, no React. A hidden item
 * takes its `children` and column `sections` with it; a section, top-level or column, left with no
 * item is dropped, so no heading is drawn over nothing. The same nav object comes back when nothing
 * in it is hidden, and an untouched item stays the declared object, so its anchor keeps one identity
 * while the hidden set changes.
 */
import type { ReadNavColumnSection, ReadNavConfig, ReadNavItem, ReadNavSection } from './types'

/** Each element kept and read; the array itself when every element came back unchanged. */
function keepAll<S>(list: ReadonlyArray<S>, keep: (entry: S) => S | undefined): ReadonlyArray<S> {
  const out: S[] = []
  for (const entry of list) {
    const next = keep(entry)
    if (next !== undefined) out.push(next)
  }
  return out.length === list.length && out.every((entry, i) => entry === list[i]) ? list : out
}

function itemWithout(item: ReadNavItem, hidden: ReadonlySet<string>): ReadNavItem | undefined {
  if (hidden.has(item.id)) return undefined
  const children = item.children && keepAll(item.children, (child) => itemWithout(child, hidden))
  const sections =
    item.sections &&
    keepAll(item.sections, (group): ReadNavColumnSection | undefined => {
      const items = keepAll(group.items, (child) => itemWithout(child, hidden))
      if (items.length === 0 && group.items.length > 0) return undefined
      return items === group.items ? group : { ...group, items }
    })
  if (children === item.children && sections === item.sections) return item
  return {
    ...item,
    ...(children !== undefined && { children }),
    ...(sections !== undefined && { sections }),
  }
}

export function withoutHidden(nav: ReadNavConfig, hidden: ReadonlySet<string>): ReadNavConfig {
  if (hidden.size === 0) return nav
  const sections = keepAll(nav.sections, (section): ReadNavSection | undefined => {
    const items = keepAll(section.items, (item) => itemWithout(item, hidden))
    if (items.length === 0 && section.items.length > 0) return undefined
    return items === section.items ? section : { ...section, items }
  })
  const pinned = nav.pinned && keepAll(nav.pinned, (item) => itemWithout(item, hidden))
  if (sections === nav.sections && pinned === nav.pinned) return nav
  return { ...nav, sections, ...(pinned !== undefined && { pinned }) }
}
