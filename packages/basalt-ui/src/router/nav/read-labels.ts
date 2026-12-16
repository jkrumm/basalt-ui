/**
 * `navAt`: a nav declaration with every label read at one locale. Pure, no React. An item whose
 * labels are all strings comes back as the declared object itself; a lazy one is copied once per
 * locale (cached on the declared object), so its anchor and its row keep one identity while the
 * language holds.
 */
import { readLabel, readOptionalLabel } from '../../core/label'
import type {
  AnyNavColumnSection,
  AnyNavConfig,
  AnyNavItem,
  AnyNavSection,
  ReadNavColumnSection,
  ReadNavConfig,
  ReadNavItem,
  ReadNavSection,
} from './types'

const copies = new WeakMap<object, Map<string, unknown>>()

function cached<R>(source: object, locale: string, build: () => R): R {
  let byLocale = copies.get(source)
  if (byLocale === undefined) {
    byLocale = new Map()
    copies.set(source, byLocale)
  }
  if (byLocale.has(locale)) return byLocale.get(locale) as R
  const built = build()
  byLocale.set(locale, built)
  return built
}

/** Each element read; the array itself when every element came back unchanged. */
function readAll<S, R>(list: ReadonlyArray<S>, read: (entry: S) => R): ReadonlyArray<R> {
  const out = list.map(read)
  return out.every((entry, i) => (entry as unknown) === list[i]) ? (list as unknown as R[]) : out
}

function itemAt(item: AnyNavItem, locale: string): ReadNavItem {
  return cached(item, locale, () => {
    const label = readLabel(item.label, locale)
    const short = readOptionalLabel(item.short, locale)
    const description = readOptionalLabel(item.description, locale)
    const children = item.children && readAll(item.children, (child) => itemAt(child, locale))
    const sections =
      item.sections && readAll(item.sections, (group) => columnSectionAt(group, locale))
    if (
      label === item.label &&
      short === item.short &&
      description === item.description &&
      children === item.children &&
      sections === item.sections
    ) {
      return item as ReadNavItem
    }
    return {
      ...item,
      label,
      ...(short !== undefined && { short }),
      ...(description !== undefined && { description }),
      ...(children !== undefined && { children }),
      ...(sections !== undefined && { sections }),
    } as ReadNavItem
  })
}

function columnSectionAt(group: AnyNavColumnSection, locale: string): ReadNavColumnSection {
  return cached(group, locale, () => {
    const label = readLabel(group.label, locale)
    const items = readAll(group.items, (item) => itemAt(item, locale))
    if (label === group.label && items === group.items) return group as ReadNavColumnSection
    return { ...group, label, items }
  })
}

function sectionAt(section: AnyNavSection, locale: string): ReadNavSection {
  return cached(section, locale, () => {
    const label = readLabel(section.label, locale)
    const items = readAll(section.items, (item) => itemAt(item, locale))
    const mobile = section.mobile
    const mobileLabel =
      mobile === undefined || mobile === false ? undefined : readOptionalLabel(mobile.label, locale)
    const sameMobile = mobile === undefined || mobile === false || mobileLabel === mobile.label
    if (label === section.label && items === section.items && sameMobile) {
      return section as ReadNavSection
    }
    return {
      ...section,
      label,
      items,
      ...(!sameMobile &&
        typeof mobile === 'object' && { mobile: { ...mobile, label: mobileLabel } }),
    } as ReadNavSection
  })
}

/** The nav with its labels read at `locale`; the same object again for the same nav and locale. */
export function navAt(nav: AnyNavConfig, locale: string): ReadNavConfig {
  return cached(nav, locale, () => {
    const sections = readAll(nav.sections, (section) => sectionAt(section, locale))
    const pinned = nav.pinned && readAll(nav.pinned, (item) => itemAt(item, locale))
    if (sections === nav.sections && pinned === nav.pinned) return nav as ReadNavConfig
    return { ...nav, sections, ...(pinned !== undefined && { pinned }) } as ReadNavConfig
  })
}
