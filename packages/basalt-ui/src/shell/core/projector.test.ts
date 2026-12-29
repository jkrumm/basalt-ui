/**
 * The projector: rail rows, section folds, block rows, badge rollups and the attention assertion,
 * plus the seeded property test of the phone rows (invariant 14: never two `aria-current`).
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { Mock } from 'bun:test'
import { badgeTone, isLit, litAttentionIds, rollupBadges } from './badges'
import type { RailBlock } from '../contract'
import { phoneGroups } from './phone-groups'
import type { PhoneRow } from './phone-groups'
import { createNavRuntimeDouble } from './nav-runtime'
import { createRailProjector, projectRail } from './projector'
import type { RailRow } from './projector'
import type { BadgeMap, CoreNavConfig, CoreNavItem, CoreNavSection } from './types'

const NO_STATE = { activeId: undefined, ancestorIds: new Set<string>() }
const item = (id: string, extra: Partial<CoreNavItem> = {}): CoreNavItem => ({
  id,
  label: id,
  ...extra,
})

const NAV: CoreNavConfig = {
  sections: [
    {
      id: 'training',
      label: 'Training',
      collapsible: true,
      items: [item('overview'), item('finance', { children: [item('month')] }), item('jobs')],
    },
    {
      id: 'admin',
      label: 'Admin',
      collapsible: true,
      defaultCollapsed: true,
      items: [item('users')],
    },
    { id: 'static', label: 'Static', defaultCollapsed: true, items: [item('about')] },
  ],
  pinned: [item('settings')],
}

describe('rollupBadges', () => {
  test('counts sum, dots alone give a dot, nothing lit gives null', () => {
    expect(rollupBadges([{ count: 2 }, { count: 3 }])).toEqual({ count: 5 })
    expect(rollupBadges([{ dot: true }, null, undefined])).toEqual({ dot: true })
    // The worst tone of the dots under it, on a count too; a tone is no attention badge.
    expect(
      rollupBadges([
        { dot: true, tone: 'bad' },
        { dot: true, tone: 'warn' },
      ]),
    ).toEqual({ dot: true, tone: 'bad' })
    expect(rollupBadges([{ count: 2 }, { dot: true, tone: 'warn' }])).toEqual({
      count: 2,
      tone: 'warn',
    })
    expect(badgeTone({ dot: true, tone: 'bad', attention: true })).toBe('bad')
    expect(litAttentionIds({ a: { dot: true, tone: 'bad' } })).toEqual([])
    expect(rollupBadges([{ dot: true }, { count: 1 }])).toEqual({ count: 1 })
    expect(rollupBadges([{ count: 0 }, null])).toBeNull()
    expect(rollupBadges([])).toBeNull()
  })

  test('a dot keeps its words only when every lit dot says the same', () => {
    const lost = { dot: true, label: 'Connection lost' } as const
    expect(rollupBadges([lost, null, { count: 0 }])).toEqual(lost)
    expect(rollupBadges([lost, lost])).toEqual(lost)
    expect(rollupBadges([lost, { dot: true }])).toEqual({ dot: true })
    expect(rollupBadges([lost, { dot: true, label: 'Update ready' }])).toEqual({ dot: true })
    expect(rollupBadges([lost, { count: 2 }])).toEqual({ count: 2 })
  })

  test('a live or worded count never paints over another badge attention', () => {
    for (const calm of [{ live: 2 }, { count: 1, text: 'new' }] as const) {
      const rolled = rollupBadges([{ count: 3, attention: true }, calm])
      expect(badgeTone(rolled)).toBe('warn')
    }
  })

  test('attention survives the rollup as the one warn color; an unlit attention badge does not', () => {
    const rolled = rollupBadges([
      { count: 2, attention: true },
      { count: 1, attention: true },
      { dot: true },
    ])
    expect(rolled).toEqual({ count: 3, attention: true })
    expect(badgeTone(rolled)).toBe('warn')
    expect(rollupBadges([{ count: 0, attention: true }, { count: 1 }])).toEqual({ count: 1 })
    expect(badgeTone({ count: 0, attention: true })).toBe('neutral')
    expect(isLit({ count: 0 })).toBe(false)
  })
})

describe('projectRail', () => {
  test('rows hold the declared item, carry depth, and exactly one is active', () => {
    const runtime = createNavRuntimeDouble(NAV, 'month', ['finance'])
    const rail = projectRail({ nav: runtime.nav, state: runtime.getState() })
    const finance = rail.sections[0]?.rows[1]
    expect(finance?.item).toBe(NAV.sections[0]!.items[1]!)
    expect(finance?.ancestor).toBe(true)
    expect(finance?.active).toBe(false)
    expect(finance?.children[0]?.active).toBe(true)
    expect(finance?.children[0]?.depth).toBe(1)
    expect(rail.sections[0]?.containsActive).toBe(true)
    expect(rail.sections[1]?.containsActive).toBe(false)
    expect(rail.pinned.map((row) => row.id)).toEqual(['settings'])
  })

  test('section fold is keyed by section id, seeded by defaultCollapsed, false when not collapsible', () => {
    const rail = projectRail({ nav: NAV, state: NO_STATE, folds: { training: true } })
    expect(rail.sections.map((s) => [s.foldKey, s.folded])).toEqual([
      ['sidebar-section:training', true],
      ['sidebar-section:admin', true],
      ['sidebar-section:static', false],
    ])
    const unfolded = projectRail({ nav: NAV, state: NO_STATE, folds: { admin: false } })
    expect(unfolded.sections[1]?.folded).toBe(false)
  })

  test('badges: a row rolls up its children, a section its rows; the tone follows attention', () => {
    const badges: BadgeMap = {
      finance: { count: 2 },
      month: { count: 1, attention: true },
      jobs: { dot: true },
    }
    const rail = projectRail({ nav: NAV, state: NO_STATE, badges })
    const [overview, finance, jobs] = rail.sections[0]!.rows
    expect(overview?.rollup).toBeNull()
    expect(finance?.badge).toEqual({ count: 2 })
    expect(finance?.rollup).toEqual({ count: 3, attention: true })
    expect(finance?.tone).toBe('warn')
    expect(jobs?.rollup).toEqual({ dot: true })
    expect(rail.sections[0]?.rollup).toEqual({ count: 3, attention: true })
    expect(rail.sections[1]?.rollup).toBeNull()
  })

  test('blocks split by placement and carry their rail form and fold key', () => {
    const blocks: RailBlock[] = [
      { kind: 'progress', id: 'quota', label: 'Quota', value: 0.7 },
      {
        kind: 'custom',
        id: 'tree',
        collapsed: { label: 'Library', icon: () => null },
        render: () => null,
      },
    ]
    const rail = projectRail({ nav: NAV, state: NO_STATE, blocks })
    expect(rail.blocks.nav.map((b) => [b.id, b.rail])).toEqual([['tree', 'icon']])
    expect(rail.blocks.bottom.map((b) => [b.id, b.rail, b.foldKey])).toEqual([
      ['quota', 'ring', 'sidebar-block:quota'],
    ])
  })
})

describe('createRailProjector: the attention assertion', () => {
  let warn: Mock<typeof console.warn>
  const warnings = (): string[] => warn.mock.calls.map((args) => args.map(String).join(' '))
  beforeEach(() => {
    warn = spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    warn.mockRestore()
  })

  const twoLit: BadgeMap = {
    finance: { count: 3, attention: true },
    jobs: { dot: true, attention: true },
    users: { count: 1 },
  }

  test('two attention badges lit raise the dev assertion once; the rollup shows one warn color', () => {
    const project = createRailProjector()
    const first = project({ nav: NAV, state: NO_STATE, badges: twoLit })
    project({ nav: NAV, state: NO_STATE, badges: twoLit })
    project({ nav: NAV, state: NO_STATE, badges: { ...twoLit } })
    expect(warnings()).toHaveLength(1)
    expect(warnings()[0]).toContain('"finance", "jobs"')
    expect(first.sections[0]?.rollup).toEqual({ count: 3, attention: true })
    expect(first.sections[0]?.tone).toBe('warn')
    const tones = new Set(first.sections.flatMap((s) => [s.tone, ...s.rows.map((r) => r.tone)]))
    expect([...tones].toSorted()).toEqual(['neutral', 'warn'])
  })

  test('one lit attention badge, or two where one is unlit, raises nothing', () => {
    const project = createRailProjector()
    project({ nav: NAV, state: NO_STATE, badges: { finance: { count: 3, attention: true } } })
    project({
      nav: NAV,
      state: NO_STATE,
      badges: { finance: { count: 3, attention: true }, jobs: { count: 0, attention: true } },
    })
    expect(warnings()).toHaveLength(0)
  })

  test('each projector asserts on its own, and production is silent', () => {
    const calls: string[][] = []
    createRailProjector({ onAttentionConflict: (ids) => calls.push([...ids]) })({
      nav: NAV,
      state: NO_STATE,
      badges: twoLit,
    })
    expect(calls).toEqual([['finance', 'jobs']])

    const env = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      createRailProjector()({ nav: NAV, state: NO_STATE, badges: twoLit })
    } finally {
      if (env === undefined) delete process.env.NODE_ENV
      else process.env.NODE_ENV = env
    }
    expect(warnings()).toHaveLength(0)
  })

  test('the rail and the phone agree on the one active destination', () => {
    const runtime = createNavRuntimeDouble(NAV, 'jobs')
    const input = { nav: runtime.nav, state: runtime.getState() }
    expect(createRailProjector()(input).sections[0]?.rows[2]?.active).toBe(true)
    const rows = phoneGroups(input).flatMap((group) => [...walkRows(group.rows)])
    expect(rows.filter((row) => row.active).map((row) => row.id)).toEqual(['jobs'])
  })
})

// ── seeded property test ─────────────────────────────────────────────────────────────────────────

/** mulberry32: a tiny seeded PRNG, so a failing case replays from its seed. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rng = () => number

function genNav(rng: Rng): { nav: CoreNavConfig; ids: string[] } {
  let counter = 0
  const ids: string[] = []
  const genItem = (depth: number): CoreNavItem => {
    const id = `i${counter++}`
    ids.push(id)
    const children =
      depth < 2 && rng() < 0.3
        ? Array.from({ length: 1 + Math.floor(rng() * 3) }, () => genItem(depth + 1))
        : undefined
    return {
      id,
      label: id,
      ...(rng() < 0.2 && { mobile: false as const }),
      ...(rng() < 0.1 && { disabled: true }),
      ...(children && { children }),
    }
  }
  const genItems = (): CoreNavItem[] =>
    Array.from({ length: 1 + Math.floor(rng() * 5) }, () => genItem(0))
  const sections: CoreNavSection[] = Array.from({ length: 1 + Math.floor(rng() * 4) }, (_, i) => {
    const roll = rng()
    const mobile = roll < 0.15 ? false : roll < 0.4 ? { label: `Slot ${i}` } : undefined
    return {
      id: `s${i}`,
      label: `S${i}`,
      items: genItems(),
      ...(mobile !== undefined && { mobile }),
    }
  })
  const nav: CoreNavConfig = {
    sections,
    ...(rng() < 0.4 && { pinned: genItems() }),
  }
  return { nav, ids }
}

function* walkRows(rows: readonly PhoneRow[]): Generator<PhoneRow> {
  for (const row of rows) {
    yield row
    yield* walkRows(row.children)
  }
}

function* walkRail(rows: readonly RailRow[]): Generator<RailRow> {
  for (const row of rows) {
    yield row
    yield* walkRail(row.children)
  }
}

describe('property: generated nav and coverage', () => {
  test('at most one phone row and exactly the active rail row is current; never two aria-current', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const rng = mulberry32(seed)
      const { nav, ids } = genNav(rng)
      for (const activeId of [undefined, ...ids]) {
        const state = { activeId, ancestorIds: new Set<string>() }
        const current = phoneGroups({ nav, state })
          .flatMap((group) => [...walkRows(group.rows)])
          .filter((row) => row.active)
          .map((row) => row.id)
        expect({ seed, activeId, current: current.length <= 1 }).toEqual({
          seed,
          activeId,
          current: true,
        })
        if (current.length === 1) expect(current[0]).toBe(activeId)

        const rail = projectRail({ nav, state })
        const railActive = [
          ...rail.sections.flatMap((s) => [...walkRail(s.rows)]),
          ...walkRail(rail.pinned),
        ].filter((r) => r.active)
        expect(railActive.length).toBe(activeId === undefined ? 0 : 1)
      }
    }
  })

  test('every visible destination is a phone row exactly once, a hidden one never', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { nav } = genNav(mulberry32(seed))
      const reached = phoneGroups({ nav, state: NO_STATE })
        .flatMap((group) => [...walkRows(group.rows)])
        .map((row) => row.id)
      const visible: string[] = []
      const visit = (items: readonly CoreNavItem[]): void => {
        for (const it of items) {
          if (it.mobile !== false) visible.push(it.id)
          visit(it.children ?? [])
        }
      }
      for (const s of nav.sections) if (s.mobile !== false) visit(s.items)
      visit(nav.pinned ?? [])
      expect({ seed, ids: reached.toSorted() }).toEqual({ seed, ids: visible.toSorted() })
    }
  })
})
