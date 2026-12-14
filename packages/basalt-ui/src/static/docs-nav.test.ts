import { describe, expect, test } from 'bun:test'
import { siteDocsNav } from './docs-nav'
import type { DocsNavPage } from './docs-nav'

const page = (href: string, group: string, order: number): DocsNavPage => ({
  href,
  title: href.slice(1),
  group,
  order,
})

// Out of `order` inside each group, and the groups interleaved.
const PAGES = [
  page('/tokens', 'Design', 2),
  page('/install', 'Start', 2),
  page('/color', 'Design', 1),
  page('/intro', 'Start', 1),
]

const hrefs = (current: string): (string | undefined)[] => {
  const { prev, next } = siteDocsNav(PAGES, current)
  return [prev?.href, next?.href]
}

describe('siteDocsNav', () => {
  test('titles one group per name, in the order of the first page that names it', () => {
    expect(siteDocsNav(PAGES, '/intro').groups.map((g) => g.title)).toEqual(['Design', 'Start'])
  })

  test('sorts the links of a group by order', () => {
    const links = siteDocsNav(PAGES, '/intro').groups.map((g) => g.links.map((l) => l.href))
    expect(links).toEqual([
      ['/color', '/tokens'],
      ['/intro', '/install'],
    ])
  })

  test('marks the current page and no other', () => {
    const links = siteDocsNav(PAGES, '/tokens').groups.flatMap((g) => g.links)
    expect(links.filter((l) => l.current === true)).toEqual([
      { href: '/tokens', label: 'tokens', current: true },
    ])
  })

  test('takes the neighbours across a group edge', () => {
    expect(hrefs('/tokens')).toEqual(['/color', '/intro'])
    expect(hrefs('/intro')).toEqual(['/tokens', '/install'])
  })

  test('has no previous before the first page and no next after the last', () => {
    expect(siteDocsNav(PAGES, '/color')).not.toHaveProperty('prev')
    expect(siteDocsNav(PAGES, '/install')).not.toHaveProperty('next')
  })

  test('has neither for an address no page has', () => {
    const nav = siteDocsNav(PAGES, '/nowhere')
    expect(nav).not.toHaveProperty('prev')
    expect(nav).not.toHaveProperty('next')
  })
})
