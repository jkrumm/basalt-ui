/**
 * The trail against the playground's shapes: a flat tour, a forms group, a nav item with children,
 * a record route and a route that names itself through `staticData.title`.
 */
import { describe, expect, test } from 'bun:test'
import { buildCrumbs, CRUMB_LEAF_ROOM, foldCrumbs } from './crumbs'
import type { CrumbInput, CrumbNavEntry, CrumbNavItem, CrumbTrail } from './crumbs'

const item = (id: string, label: string, to: string, params?: object): CrumbNavItem => ({
  id,
  label,
  link: params === undefined ? { to } : { to, params },
})

const FLEET = item('fleet', 'Fleet', '/fleet')
const ENTRIES: CrumbNavEntry[] = [
  { item: item('home', 'Start', '/'), ancestors: [], section: 'Tour' },
  { item: item('parts', 'Parts', '/ref/parts'), ancestors: [], section: 'Tour' },
  {
    item: item('supplier', 'Supplier', '/ref/suppliers/$id', { id: 'sup-1' }),
    ancestors: [],
    section: 'Tour',
  },
  { item: FLEET, ancestors: [], section: 'Tour' },
  { item: item('services', 'Services', '/fleet/services'), ancestors: [FLEET], section: 'Tour' },
  {
    item: item('inputs', 'Inputs and states', '/kit/forms/inputs'),
    ancestors: [],
    section: 'Kit: Forms',
  },
  { item: item('run', 'Run', '/runs/$id'), ancestors: [], section: 'Runs' },
]

/** The router's `navItemPath` in miniature: a pinned param is its value, an unpinned one the pathname's segment. */
const pathOf =
  (pathname: string) =>
  (nav: CrumbNavItem): string | undefined => {
    const template = nav.link.to.split('/').filter(Boolean)
    const path = pathname.split('/').filter(Boolean)
    if (template.length > path.length) return undefined
    const params = (nav.link.params ?? {}) as Record<string, string>
    return `/${template.map((seg, i) => (seg.startsWith('$') ? (params[seg.slice(1)] ?? path[i]) : seg)).join('/')}`
  }

function trail(
  pathname: string,
  activeId: string | undefined,
  over: Partial<CrumbInput> = {},
): CrumbTrail {
  return buildCrumbs({
    entries: ENTRIES,
    activeId,
    pathname,
    pathOf: pathOf(pathname),
    routes: [],
    claim: undefined,
    fallbackLabel: ENTRIES.find((e) => e.item.id === activeId)?.item.label,
    compact: false,
    missing: false,
    ...over,
  })
}

const labels = (t: CrumbTrail): (string | undefined)[] => [
  t.section,
  ...t.ancestors.map((a) => a.label),
  t.leaf,
]

describe('buildCrumbs', () => {
  test('parentOnly draws the parents and the leaf, nothing from the nav or the address', () => {
    const claim = {
      title: 'checkout',
      parent: [
        { label: 'Products', href: '/factory' },
        { label: 'argo', href: '/products/argo' },
      ],
    }
    const over = { routes: [{ pathname: '/fleet/services/checkout', title: 'Checkout' }] }
    expect(
      labels(trail('/fleet/services/checkout/logs', 'services', { ...over, claim })),
    ).toContain('Fleet')
    expect(
      labels(
        trail('/fleet/services/checkout/logs', 'services', {
          ...over,
          claim: { ...claim, parentOnly: true },
        }),
      ),
    ).toEqual([undefined, 'Products', 'argo', 'checkout'])
  })

  test('a top-level page is its section and its label', () => {
    expect(labels(trail('/ref/parts', 'parts'))).toEqual(['Tour', 'Parts'])
    expect(labels(trail('/kit/forms/inputs', 'inputs'))).toEqual([
      'Kit: Forms',
      'Inputs and states',
    ])
  })

  test('a route two levels under a nav item names every ancestor, each a link', () => {
    const t = trail('/fleet/services/checkout/logs', 'services', {
      routes: [{ pathname: '/fleet/services/checkout', title: 'checkout' }],
      claim: { title: 'Logs' },
    })
    expect(labels(t)).toEqual(['Tour', 'Fleet', 'Services', 'checkout', 'Logs'])
    expect(t.ancestors.map((a) => a.kind)).toEqual(['nav', 'nav', 'href'])
    const last = t.ancestors.at(-1)
    expect(last?.kind === 'href' && last.href).toBe('/fleet/services/checkout')
  })

  test('a record route ends on its record name, after the parent the page names', () => {
    const t = trail('/ref/suppliers/sup-1', 'supplier', {
      claim: {
        title: 'Brenner Verbindungstechnik',
        parent: { label: 'Parts', href: '/ref/parts' },
      },
    })
    expect(labels(t)).toEqual(['Tour', 'Parts', 'Brenner Verbindungstechnik'])
  })

  test('a parent the trail already names is not repeated', () => {
    const t = trail('/fleet/services/checkout', 'services', {
      claim: { title: 'checkout', parent: { label: 'Services', href: '/fleet/services' } },
    })
    expect(labels(t)).toEqual(['Tour', 'Fleet', 'Services', 'checkout'])
  })

  test('a parent that links where an ancestor does takes its place', () => {
    const t = trail('/fleet/services/checkout', 'services', {
      claim: { title: 'checkout', parent: { label: 'All services', href: '/fleet/services?q=' } },
    })
    expect(labels(t)).toEqual(['Tour', 'Fleet', 'All services', 'checkout'])
  })

  test('parents draw in their order, the nearest last, and a phone keeps them all', () => {
    const claim = {
      title: 'Mail settings',
      parent: [
        { label: 'Products', href: '/products' },
        { label: 'Argo', href: '/products/argo' },
      ],
    }
    const t = trail('/ref/suppliers/sup-1', 'supplier', { claim })
    expect(labels(t)).toEqual(['Tour', 'Products', 'Argo', 'Mail settings'])
    expect(t.ancestors.map((a) => (a.kind === 'href' ? a.href : a.kind))).toEqual([
      '/products',
      '/products/argo',
    ])
    const phone = trail('/ref/suppliers/sup-1', 'supplier', { claim, compact: true })
    expect(labels(phone)).toEqual([undefined, 'Products', 'Argo', 'Mail settings'])
  })

  test('two parents of one name both draw', () => {
    const t = trail('/ref/suppliers/sup-1', 'supplier', {
      claim: {
        title: 'A change',
        parent: [
          { label: 'Factory', href: '/products/factory' },
          { label: 'Factory', href: '/plans/factory' },
        ],
      },
    })
    expect(labels(t)).toEqual(['Tour', 'Factory', 'Factory', 'A change'])
  })

  test('a parent that is already an ancestor keeps the parents in order', () => {
    const t = trail('/fleet/services/checkout', 'services', {
      claim: {
        title: 'checkout',
        parent: [
          { label: 'Products', href: '/products' },
          { label: 'All services', href: '/fleet/services' },
        ],
      },
    })
    expect(labels(t)).toEqual(['Tour', 'Fleet', 'Products', 'All services', 'checkout'])
  })

  test('a nav item on a param route is concrete against the pathname', () => {
    const t = trail('/runs/7/logs', 'run', { claim: { title: 'Logs' } })
    expect(labels(t)).toEqual(['Runs', 'Run', 'Logs'])
    const run = t.ancestors[0]
    expect(run?.kind === 'nav' && run.item.id).toBe('run')
  })

  test('a compact screen keeps every ancestor and drops the section', () => {
    const t = trail('/fleet/services/checkout', 'services', {
      claim: { title: 'checkout' },
      compact: true,
    })
    expect(labels(t)).toEqual([undefined, 'Fleet', 'Services', 'checkout'])
  })

  test('a narrow strip folds the far ancestors first, then draws the nearest as the way back', () => {
    const widths = { ancestors: [40, 60, 100], separator: 6, gap: 8, leaf: 100 }
    expect(foldCrumbs(widths, 400)).toEqual({ from: 0, back: false })
    expect(foldCrumbs(widths, 320)).toEqual({ from: 1, back: false })
    expect(foldCrumbs(widths, 225)).toEqual({ from: 2, back: false })
    expect(foldCrumbs(widths, 200)).toEqual({ from: 2, back: true })
  })

  test('a long title keeps only its room, and a trail with no ancestor has no way back', () => {
    const one = { ancestors: [40], separator: 6, gap: 8, leaf: 500 }
    expect(foldCrumbs(one, 40 + 6 + 16 + CRUMB_LEAF_ROOM)).toEqual({ from: 0, back: false })
    expect(foldCrumbs({ ...one, ancestors: [] }, 50)).toEqual({ from: 0, back: false })
  })

  test('a section with no label draws no section part', () => {
    const entries: CrumbNavEntry[] = [
      { item: item('a', 'Alpha', '/alpha'), ancestors: [], section: '' },
    ]
    const t = trail('/alpha', 'a', { entries, fallbackLabel: 'Alpha' })
    expect(t.section).toBeUndefined()
    expect(labels(t)).toEqual([undefined, 'Alpha'])
  })

  test('a path no route matched is the leaf alone', () => {
    const t = trail('/fleet/nope', 'fleet', { missing: true, fallbackLabel: 'Not found' })
    expect(labels(t)).toEqual([undefined, 'Not found'])
  })
})
