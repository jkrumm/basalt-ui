/**
 * Widget scope against a memory-history router: the seven precedence cases, history, render
 * isolation, `useOverrides`, `retain` on a layout route (S8), the definition guards, and a range
 * or a multi as a widget field (owned or bound). Type-level negatives live in
 * `tests/controls/golden/ctl3-widgets-types.check.tsx`.
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { createElement, memo } from 'react'
import { act, cleanup, render } from '@testing-library/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { defineControls, resetControlsOwnersForTests } from './define'
import { field } from './field'
import { assertNoWidgetClash } from './widgets'
import { handleOptions } from '../../core/label'

type Loose = {
  load(): Promise<void>
  navigate(o: object): Promise<void>
  history: { length: number }
  state: { location: { href: string; search: Record<string, unknown> } }
}

type Mountable = { validateSearch: unknown; middlewares: unknown }

type Tree = { path: string; store?: Mountable; children?: Tree[]; component?: () => unknown }

const build = (parent: unknown, trees: Tree[]): unknown[] =>
  trees.map((tree) => {
    const route = createRoute({
      getParentRoute: () => parent as never,
      path: tree.path,
      ...(tree.store
        ? {
            validateSearch: tree.store.validateSearch as never,
            search: { middlewares: tree.store.middlewares as never },
          }
        : {}),
      component: (tree.component ?? (() => createElement(Outlet))) as never,
    })
    const kids = tree.children ? build(route, tree.children) : []
    return kids.length > 0 ? route.addChildren(kids as never) : route
  })

async function mount(o: {
  root: Mountable
  tree: Tree[]
  url: string
  chrome?: () => unknown
}): Promise<{ router: Loose; entries: () => number }> {
  const root = createRootRoute({
    validateSearch: o.root.validateSearch as never,
    search: { middlewares: o.root.middlewares as never },
    component: () => createElement('div', null, o.chrome?.() as never, createElement(Outlet)),
  })
  const create = createRouter as unknown as (opts: object) => Loose
  const history = createMemoryHistory({ initialEntries: [o.url] })
  const router = create({
    routeTree: root.addChildren(build(root, o.tree) as never),
    history,
  })
  await router.load()
  render(createElement(RouterProvider as unknown as (p: { router: Loose }) => null, { router }))
  return { router, entries: () => history.length }
}

const RANGES = ['1h', '24h', '7d', '30d'] as const

function stores() {
  const globals = defineControls({
    id: 'globals',
    scope: 'global',
    fields: { range: field.enum(RANGES, '24h'), regions: field.multi(['eu', 'us'], []) },
  })
  const overview = defineControls({
    id: 'overview',
    scope: 'page',
    resets: ['page'],
    fields: { tab: field.enum(['all', 'errors'], 'all'), page: field.number({ fallback: 0 }) },
    widgets: {
      latency: { range: globals.field.range },
      errors: { range: globals.field.range },
    },
  })
  return { globals, overview }
}

const text = (id: string): string | null =>
  document.querySelector(`[data-testid="${id}"]`)?.textContent ?? null

type Renders = { pill: number; latency: number; errors: number }
const zeroRenders = (): Renders => ({ pill: 0, latency: 0, errors: 0 })

/** What the page's own components lend a test: the latency card's setter, read inside the router. */
const lent: { set: (v: never) => void } = { set: () => {} }

function chrome(s: ReturnType<typeof stores>, renders: Renders) {
  const Pill = () => {
    renders.pill += 1
    const [range] = s.globals.field.range.useValue()
    return createElement('span', { 'data-testid': 'pill' }, range)
  }
  const Lend = () => {
    lent.set = s.overview.widget.latency.range.useValue()[1] as never
    return null
  }
  return () => createElement('div', null, createElement(Pill), createElement(Lend))
}

function page(s: ReturnType<typeof stores>, renders: Renders) {
  const Card = memo(function Card({ id }: { id: 'latency' | 'errors' }) {
    renders[id] += 1
    const handle = s.overview.widget[id].range
    const [value] = handle.useValue()
    const { source, inherited } = handle.useSource()
    return createElement(
      'div',
      { 'data-testid': id, 'data-source': source, 'data-inherited': inherited },
      value,
    )
  })
  const Cue = () => {
    const overrides = s.overview.useOverrides()
    return createElement(
      'button',
      { 'data-testid': 'reset', onClick: overrides.clearAll },
      overrides.keys.join(','),
    )
  }
  return () =>
    createElement(
      'main',
      null,
      createElement(Card, { id: 'latency' }),
      createElement(Card, { id: 'errors' }),
      createElement(Cue),
    )
}

beforeEach(() => resetControlsOwnersForTests())
afterEach(() => cleanup())

async function overviewApp(url: string, renders: Renders = zeroRenders()) {
  const s = stores()
  const app = await mount({
    root: s.globals,
    tree: [
      { path: '/overview', store: s.overview, component: page(s, renders) as never },
      { path: '/other' },
    ],
    url,
    chrome: chrome(s, renders),
  })
  return { s, ...app }
}

describe('widget precedence (7 cases)', () => {
  test('1. a widget inherits the global and shows the effective value', async () => {
    await overviewApp('/overview?range=7d')
    expect(text('latency')).toBe('7d')
    expect(document.querySelector('[data-testid="latency"]')?.getAttribute('data-source')).toBe(
      'inherited',
    )
  })

  test('2. an override wins for its own card only, and writes only its w. key', async () => {
    const { router } = await overviewApp('/overview?range=7d')
    await act(async () => {
      lent.set('30d' as never)
      await router.load()
    })
    expect(router.state.location.search).toMatchObject({ range: '7d', 'w.latency.range': '30d' })
    expect(text('latency')).toBe('30d')
    expect(text('errors')).toBe('7d')
    expect(text('pill')).toBe('7d')
  })

  test('3. a global change flows to the cards without an override, not to the overridden one', async () => {
    const { router } = await overviewApp('/overview?range=7d&w.latency.range=30d')
    await act(async () => {
      await router.navigate({ to: '.', search: (prev: object) => ({ ...prev, range: '1h' }) })
    })
    expect(text('pill')).toBe('1h')
    expect(text('errors')).toBe('1h')
    expect(text('latency')).toBe('30d')
  })

  test('4. clear() drops the key and the card returns to the global', async () => {
    const { s, router } = await overviewApp('/overview?range=7d&w.latency.range=30d')
    await act(async () => {
      s.overview.widget.latency.range.clear()
      await router.load()
    })
    expect(router.state.location.search).not.toHaveProperty('w.latency.range')
    expect(text('latency')).toBe('7d')
  })

  test('5. an override equal to the global still pins', async () => {
    const { router } = await overviewApp('/overview?range=7d')
    await act(async () => {
      lent.set('7d' as never)
      await router.load()
    })
    expect(router.state.location.search).toMatchObject({ 'w.latency.range': '7d' })
    await act(async () => {
      await router.navigate({ to: '.', search: (prev: object) => ({ ...prev, range: '1h' }) })
    })
    expect(text('latency')).toBe('7d')
    expect(text('errors')).toBe('1h')
    expect(document.querySelector('[data-testid="latency"]')?.getAttribute('data-source')).toBe(
      'override',
    )
  })

  test('6. Reset overrides clears every w. key and nothing else', async () => {
    const { router } = await overviewApp(
      '/overview?range=7d&tab=errors&w.latency.range=30d&w.errors.range=1h',
    )
    expect(text('reset')).toBe('w.latency.range,w.errors.range')
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[data-testid="reset"]')?.click()
      await router.load()
    })
    const search = router.state.location.search
    expect(search).toMatchObject({ range: '7d', tab: 'errors' })
    expect(search).not.toHaveProperty('w.latency.range')
    expect(search).not.toHaveProperty('w.errors.range')
    expect(text('reset')).toBe('')
  })

  test('7. a deep link with override and global both set honours the override and rewrites nothing', async () => {
    const { router, entries } = await overviewApp('/overview?range=7d&w.latency.range=30d')
    const before = router.state.location.href
    expect(text('latency')).toBe('30d')
    expect(text('pill')).toBe('7d')
    expect(document.querySelector('[data-testid="latency"]')?.getAttribute('data-inherited')).toBe(
      '7d',
    )
    expect(router.state.location.href).toBe(before)
    expect(entries()).toBe(1)
  })

  test('an invalid override or global falls through to the next layer', async () => {
    await overviewApp('/overview?range=bogus&w.latency.range=nope&w.errors.range=7d')
    expect(text('pill')).toBe('24h')
    expect(text('latency')).toBe('24h')
    expect(text('errors')).toBe('7d')
  })
})

describe('widget writes', () => {
  test('a widget write replaces history and never touches the page `resets`', async () => {
    const { router, entries } = await overviewApp('/overview?page=3')
    await act(async () => {
      lent.set('7d' as never)
      await router.load()
    })
    expect(entries()).toBe(1)
    expect(router.state.location.search).toMatchObject({ page: 3, 'w.latency.range': '7d' })
  })

  test('an override survives an unrelated page write and a link keeps it typed', async () => {
    const { s, router } = await overviewApp('/overview?w.latency.range=30d')
    expect(s.overview.widget.latency.range.link('7d')).toEqual({
      search: { 'w.latency.range': '7d' },
      replace: true,
      resetScroll: false,
    })
    await act(async () => {
      await router.navigate({ to: '.', search: (prev: object) => ({ ...prev, tab: 'errors' }) })
    })
    expect(router.state.location.search).toMatchObject({ tab: 'errors', 'w.latency.range': '30d' })
  })

  test('a widget override re-renders neither the header pill nor the sibling card', async () => {
    const renders = zeroRenders()
    const { router } = await overviewApp('/overview?range=7d', renders)
    const before = { ...renders }
    await act(async () => {
      lent.set('30d' as never)
      await router.load()
    })
    expect(renders.latency).toBeGreaterThan(before.latency)
    expect(renders.errors).toBe(before.errors)
    expect(renders.pill).toBe(before.pill)
  })
})

describe('retain on a layout route (S8)', () => {
  test('six children keep the globals and strip defaults; leaving drops page keys', async () => {
    const globals = defineControls({
      id: 'globals',
      scope: 'global',
      fields: { range: field.enum(RANGES, '24h'), regions: field.multi(['eu', 'us'], []) },
    })
    const fin = defineControls({
      id: 'fin',
      scope: 'page',
      retain: ['month', 'q'],
      fields: {
        month: field.enum(['2025-01', '2025-02'], '2025-01'),
        q: field.string(''),
        x: field.string(''),
      },
    })
    const kids = ['a', 'b', 'c', 'd', 'e', 'f'].map((path) => ({ path }))
    const { router } = await mount({
      root: globals,
      tree: [{ path: '/fin', store: fin, children: kids }, { path: '/away' }],
      url: '/fin/a?range=7d&month=2025-02&q=acme&x=gone',
    })
    for (const kid of kids) {
      await act(async () => {
        await router.navigate({ to: `/fin/${kid.path}` })
      })
      expect(router.state.location.search).toMatchObject({
        range: '7d',
        month: '2025-02',
        q: 'acme',
      })
      expect(router.state.location.href).not.toContain('regions')
      expect(router.state.location.href).not.toContain('x=')
    }
    await act(async () => {
      await router.navigate({ to: '/away' })
    })
    expect(router.state.location.search).toEqual({ range: '7d' })
  })

  test('clear() unsets a retained key with an explicit undefined', async () => {
    const globals = defineControls({
      id: 'globals',
      scope: 'global',
      fields: { env: field.enum(['prod', 'staging'], 'prod') },
    })
    const { router } = await mount({
      root: globals,
      tree: [{ path: '/a' }],
      url: '/a?env=staging',
      chrome: () =>
        createElement(() => {
          globals.field.env.useValue()
          return null
        }),
    })
    await act(async () => {
      globals.field.env.clear()
      await router.load()
    })
    expect(router.state.location.search).not.toHaveProperty('env')
  })
})

describe('middlewares', () => {
  test('a global is [strip, retain]; a page store retains nothing unless asked', () => {
    const globals = defineControls({ id: 'g', scope: 'global', fields: { r: field.string('') } })
    const page = defineControls({ id: 'p', scope: 'page', fields: { q: field.string('') } })
    const retaining = defineControls({
      id: 'p2',
      scope: 'page',
      retain: ['q'],
      fields: { q: field.string('') },
    })
    expect(globals.middlewares).toHaveLength(2)
    expect(page.middlewares).toHaveLength(1)
    expect(retaining.middlewares).toHaveLength(2)
  })
})

describe('definition guards', () => {
  const ranges = () =>
    defineControls({ id: 'g', scope: 'global', fields: { range: field.enum(RANGES, '24h') } })

  test('widgets on a global, a bad id and an unknown retain key throw', () => {
    const g = ranges()
    expect(() =>
      defineControls({
        id: 'x',
        scope: 'global',
        fields: {},
        widgets: { w: { range: g.field.range } },
      }),
    ).toThrow('widgets belong on a page store')
    expect(() =>
      defineControls({
        id: 'p3',
        scope: 'page',
        fields: {},
        widgets: { 'a.b': { range: g.field.range } },
      }),
    ).toThrow('plain identifier')
    expect(() => defineControls({ id: 'p4', scope: 'page', fields: {}, retain: ['nope'] })).toThrow(
      'not a URL param',
    )
  })

  test('a redefinition under the same store id replaces its widget claims', () => {
    const g = ranges()
    const def = () =>
      defineControls({
        id: 'p',
        scope: 'page',
        fields: {},
        widgets: { w: { range: g.field.range } },
      })
    def()
    expect(def).not.toThrow()
  })

  test('a device field cannot be a widget source', () => {
    const device = defineControls({
      id: 'dev',
      scope: 'page',
      fields: { density: field.enum(['a', 'b'], 'a', { url: false }) },
    })
    expect(() =>
      defineControls({
        id: 'p',
        scope: 'page',
        fields: {},
        widgets: { w: { density: device.field.density } },
      }),
    ).toThrow('must bind a URL handle')
  })
})

describe('a widget field reads a lazy label at the locale it is given', () => {
  test('owned and bound alike, through the field handle path a control uses', () => {
    const de = (word: string) => (locale: string) => (locale.startsWith('de') ? `de:${word}` : word)
    const g = defineControls({
      id: 'lazy-g',
      scope: 'global',
      fields: { mode: field.enum(['a', 'b'], 'a').labels({ b: de('Bee') }) },
    })
    const page = defineControls({
      id: 'lazy-p',
      scope: 'page',
      fields: {},
      widgets: {
        card: {
          own: field.enum(['x', 'y'], 'x').labels({ y: de('Why') }),
          bound: g.field.mode,
        },
      },
    })
    const { own, bound } = page.widget.card
    expect(own.label?.('y', 'de-DE')).toBe('de:Why')
    expect(bound.label?.('b', 'de-DE')).toBe('de:Bee')
    expect(handleOptions(own, 'de-DE').map((o) => o.label)).toEqual(['x', 'de:Why'])
    expect(handleOptions(own, 'en').map((o) => o.label)).toEqual(['x', 'Why'])
  })
})

describe('a reset over widget handles', () => {
  test('useReset unsets the named widget and page fields in one navigate and keeps the rest', async () => {
    const list = defineControls({
      id: 'list',
      scope: 'page',
      fields: { tab: field.enum(['all', 'mine'], 'all'), keep: field.string('') },
      widgets: {
        toolbar: {
          q: field.string(''),
          min: field.number({ fallback: 0, min: 0, max: 10 }),
          mine: field.boolean(false),
        },
      },
    })
    let reset: () => void = () => {}
    const Card = () => {
      reset = list.useReset({
        only: [list.widget.toolbar.q, list.widget.toolbar.min, list.field.tab],
      })
      return null
    }
    const root = defineControls({ id: 'root', scope: 'global', fields: {} })
    const { router, entries } = await mount({
      root,
      tree: [{ path: '/list', store: list, component: Card as never }],
      url: '/list?tab=mine&keep=x&w.toolbar.q=a&w.toolbar.min=3&w.toolbar.mine=true',
    })
    const before = entries()
    const hrefs: string[] = []
    const stop = router.history as unknown as { subscribe(cb: () => void): () => void }
    const unsubscribe = stop.subscribe(() => hrefs.push(router.state.location.href))
    await act(async () => {
      reset()
      await router.load()
    })
    unsubscribe()
    expect(router.state.location.search).toEqual({ keep: 'x', 'w.toolbar.mine': true })
    expect(hrefs).toHaveLength(1)
    expect(entries()).toBe(before)
    expect(list.widget.toolbar.min.bounds).toMatchObject({ min: 0, max: 10 })
  })
})

describe('a widget field that owns its choice', () => {
  const COUNTS = ['working', 'waiting', 'queued'] as const

  async function trendApp(url: string) {
    const flow = defineControls({
      id: 'flow',
      scope: 'page',
      fields: { project: field.string('') },
      widgets: { trend: { count: field.enum(COUNTS, 'working').labels({ queued: 'Queued' }) } },
    })
    const handle = flow.widget.trend.count
    const Card = () => {
      const [value, set] = handle.useValue()
      const { source, inherited } = handle.useSource()
      lent.set = set as never
      return createElement(
        'div',
        { 'data-testid': 'trend', 'data-source': source, 'data-inherited': inherited },
        value,
      )
    }
    const root = defineControls({ id: 'root', scope: 'global', fields: {} })
    const app = await mount({
      root,
      tree: [{ path: '/flow', store: flow, component: Card as never }],
      url,
    })
    return { flow, ...app }
  }

  test('shows its own fallback, with nothing inherited and no page field', async () => {
    const { flow } = await trendApp('/flow')
    expect(text('trend')).toBe('working')
    const node = document.querySelector('[data-testid="trend"]')
    expect(node?.getAttribute('data-source')).toBe('own')
    expect(node?.getAttribute('data-inherited')).toBeNull()
    expect(flow.keys).toEqual(['project'])
    expect(flow.widget.trend.count.options.map((o) => o.label)).toEqual([
      'working',
      'waiting',
      'Queued',
    ])
  })

  test('a write sets only its w. key; clear() unsets it', async () => {
    const { flow, router } = await trendApp('/flow?project=argo')
    await act(async () => {
      lent.set('queued' as never)
      await router.load()
    })
    expect(router.state.location.search).toEqual({ project: 'argo', 'w.trend.count': 'queued' })
    expect(text('trend')).toBe('queued')
    expect(flow.widget.trend.count.link('waiting').search).toEqual({ 'w.trend.count': 'waiting' })
    await act(async () => {
      flow.widget.trend.count.clear()
      await router.load()
    })
    expect(router.state.location.search).toEqual({ project: 'argo' })
    expect(text('trend')).toBe('working')
  })

  test('a changed value overrides nothing: the source stays own', async () => {
    await trendApp('/flow?w.trend.count=waiting')
    expect(document.querySelector('[data-testid="trend"]')?.getAttribute('data-source')).toBe('own')
  })

  test('a deep link is honoured and an invalid value falls to the fallback', async () => {
    await trendApp('/flow?w.trend.count=waiting')
    expect(text('trend')).toBe('waiting')
    cleanup()
    await trendApp('/flow?w.trend.count=bogus')
    expect(text('trend')).toBe('working')
  })

  test('a device spec cannot be an owned widget field', () => {
    expect(() =>
      defineControls({
        id: 'dev-own',
        scope: 'page',
        fields: {},
        // @ts-expect-error a device field is not a URL field
        widgets: { w: { c: field.enum(COUNTS, 'working', { url: false }) } },
      }),
    ).toThrow('must bind a URL handle')
  })
})

describe('a widget id shared by two page stores', () => {
  const siblings = () => {
    const globals = defineControls({
      id: 'globals',
      scope: 'global',
      fields: { range: field.enum(RANGES, '24h') },
    })
    const a = defineControls({
      id: 'page-a',
      scope: 'page',
      fields: {},
      widgets: { trend: { range: globals.field.range } },
    })
    const b = defineControls({
      id: 'page-b',
      scope: 'page',
      fields: {},
      widgets: { trend: { range: globals.field.range } },
    })
    return { globals, a, b }
  }

  test('sibling routes each declare it, render, and keep their own w. key', async () => {
    const { globals, a, b } = siblings()
    const card = (store: typeof a | typeof b, testid: string) => () => {
      const [value] = store.widget.trend.range.useValue()
      return createElement('div', { 'data-testid': testid }, value)
    }
    const { router } = await mount({
      root: globals,
      tree: [
        { path: '/a', store: a, component: card(a, 'a') as never },
        { path: '/b', store: b, component: card(b, 'b') as never },
      ],
      url: '/a?w.trend.range=7d',
    })
    expect(text('a')).toBe('7d')
    await act(async () => {
      await router.navigate({ to: '/b' })
    })
    expect(text('b')).toBe('24h')
    expect(a.widget.trend.range.key).toBe('w.trend.range')
    expect(b.widget.trend.range.key).toBe('w.trend.range')
  })

  test('two stores mounted at once fail in dev and name both', () => {
    siblings()
    expect(() => assertNoWidgetClash('page-a', (other) => other === 'page-b')).toThrow(
      /"page-a".*"trend".*"page-b"/,
    )
    expect(() => assertNoWidgetClash('page-a', () => false)).not.toThrow()
  })

  test('a store mounted with a parent that declares the same id throws on its route only', async () => {
    const { globals, a, b } = siblings()
    const seen: string[] = []
    const Card = () => {
      try {
        a.widget.trend.range.useValue()
      } catch (error) {
        seen.push((error as Error).message)
      }
      return null
    }
    await mount({
      root: globals,
      tree: [
        { path: '/a', store: a, children: [{ path: 'b', store: b, component: Card as never }] },
      ],
      url: '/a/b',
    })
    expect(seen.some((m) => m.includes('"page-a"') && m.includes('"page-b"'))).toBe(true)
  })
})

// ------------------------------------------------------------------ range and multi widget fields

type Probe = {
  useValue(): readonly [unknown, (value: never) => void]
  useSource(): { source: string; inherited: unknown }
}

const setters: Record<string, (value: never) => void> = {}

function kindStores() {
  const globals = defineControls({
    id: 'globals',
    scope: 'global',
    fields: {
      window: field.range({ presets: ['7d', '30d'], fallback: '7d', custom: true }),
      regions: field.multi(['eu', 'us', 'ap'], []),
    },
  })
  const overview = defineControls({
    id: 'overview',
    scope: 'page',
    fields: { tab: field.enum(['all', 'errors'], 'all') },
    widgets: {
      trend: {
        window: field.range({ presets: ['24h', '7d'], fallback: '24h', custom: true }),
        regions: field.multi(['eu', 'us'], ['eu']),
      },
      latency: { window: globals.field.window, regions: globals.field.regions },
    },
  })
  return { globals, overview }
}

const json = (id: string): unknown => JSON.parse(text(id) ?? 'null')
const sourceOf = (id: string): string | null =>
  document.querySelector(`[data-testid="${id}"]`)?.getAttribute('data-source') ?? null

async function kindApp(url: string) {
  const s = kindStores()
  const Card = ({ id, handle }: { id: string; handle: Probe }) => {
    const [value, set] = handle.useValue()
    setters[id] = set
    return createElement(
      'div',
      { 'data-testid': id, 'data-source': handle.useSource().source },
      JSON.stringify(value),
    )
  }
  const Cue = () => {
    const overrides = s.overview.useOverrides()
    return createElement(
      'button',
      { 'data-testid': 'reset', onClick: overrides.clearAll },
      overrides.keys.join(','),
    )
  }
  const w = s.overview.widget
  const Page = () =>
    createElement(
      'main',
      null,
      createElement(Card, { id: 'trend-window', handle: w.trend.window as never }),
      createElement(Card, { id: 'trend-regions', handle: w.trend.regions as never }),
      createElement(Card, { id: 'latency-window', handle: w.latency.window as never }),
      createElement(Card, { id: 'latency-regions', handle: w.latency.regions as never }),
      createElement(Cue),
    )
  const app = await mount({
    root: s.globals,
    tree: [{ path: '/overview', store: s.overview, component: Page as never }],
    url,
  })
  return { s, ...app }
}

const set = async (router: Loose, id: string, value: unknown): Promise<void> => {
  await act(async () => {
    setters[id]?.(value as never)
    await router.load()
  })
}

describe('a range owned by the card', () => {
  test('reads its fallback, a preset and a custom window from its own URL keys', async () => {
    await kindApp('/overview')
    expect(json('trend-window')).toEqual({ preset: '24h' })
    expect(sourceOf('trend-window')).toBe('own')
    cleanup()
    await kindApp('/overview?w.trend.window=7d')
    expect(json('trend-window')).toEqual({ preset: '7d' })
    expect(sourceOf('trend-window')).toBe('own')
    cleanup()
    await kindApp(
      '/overview?w.trend.window=custom&w.trend.window.from=2026-01-01&w.trend.window.to=2026-01-31',
    )
    expect(json('trend-window')).toEqual({
      preset: 'custom',
      from: '2026-01-01',
      to: '2026-01-31',
    })
  })

  test('an incomplete or reversed custom window falls back', async () => {
    await kindApp('/overview?w.trend.window=custom&w.trend.window.from=2026-02-01')
    expect(json('trend-window')).toEqual({ preset: '24h' })
    cleanup()
    await kindApp(
      '/overview?w.trend.window=custom&w.trend.window.from=2026-02-01&w.trend.window.to=2026-01-01',
    )
    expect(json('trend-window')).toEqual({ preset: '24h' })
  })

  test('round-trips a preset and a custom window through the URL, never writing a global key', async () => {
    const { router, entries } = await kindApp('/overview')
    await set(router, 'trend-window', { preset: '7d' })
    expect(router.state.location.search).toMatchObject({ 'w.trend.window': '7d' })
    expect(json('trend-window')).toEqual({ preset: '7d' })
    await set(router, 'trend-window', { preset: 'custom', from: '2026-01-01', to: '2026-01-31' })
    expect(router.state.location.search).toMatchObject({
      'w.trend.window': 'custom',
      'w.trend.window.from': '2026-01-01',
      'w.trend.window.to': '2026-01-31',
    })
    expect(router.state.location.search).not.toHaveProperty('window')
    expect(router.state.location.search).not.toHaveProperty('from')
    expect(json('trend-window')).toEqual({
      preset: 'custom',
      from: '2026-01-01',
      to: '2026-01-31',
    })
    await set(router, 'trend-window', { preset: '24h' })
    const search = router.state.location.search
    expect(search).toMatchObject({ 'w.trend.window': '24h' })
    expect(search['w.trend.window.from']).toBeUndefined()
    expect(search['w.trend.window.to']).toBeUndefined()
    expect(entries()).toBe(1)
  })

  test('a custom write without both days is refused', async () => {
    const { router } = await kindApp('/overview')
    await set(router, 'trend-window', { preset: 'custom', from: '2026-01-01' })
    expect(router.state.location.search).not.toHaveProperty('w.trend.window')
  })

  test('clear() unsets the preset and both days; link() carries the three keys', async () => {
    const { s, router } = await kindApp(
      '/overview?w.trend.window=custom&w.trend.window.from=2026-01-01&w.trend.window.to=2026-01-31',
    )
    expect(s.overview.widget.trend.window.params).toEqual([
      'w.trend.window',
      'w.trend.window.from',
      'w.trend.window.to',
    ])
    expect(s.overview.widget.trend.window.link({ preset: '7d' })).toEqual({
      search: { 'w.trend.window': '7d' },
      replace: true,
      resetScroll: false,
    })
    await act(async () => {
      s.overview.widget.trend.window.clear()
      await router.load()
    })
    const search = router.state.location.search
    expect(search['w.trend.window']).toBeUndefined()
    expect(search['w.trend.window.from']).toBeUndefined()
    expect(search['w.trend.window.to']).toBeUndefined()
    expect(json('trend-window')).toEqual({ preset: '24h' })
    expect(s.overview.widget.trend.window.isDefault).toBe(true)
  })
})

describe('a range bound to a global', () => {
  test('inherits the global, an override pins, a global change leaves it, clear() unsets', async () => {
    const { s, router } = await kindApp('/overview?window=30d')
    expect(json('latency-window')).toEqual({ preset: '30d' })
    expect(sourceOf('latency-window')).toBe('inherited')
    await set(router, 'latency-window', { preset: '30d' })
    expect(router.state.location.search).toMatchObject({
      window: '30d',
      'w.latency.window': '30d',
    })
    expect(sourceOf('latency-window')).toBe('override')
    await act(async () => {
      await router.navigate({ to: '.', search: (prev: object) => ({ ...prev, window: '7d' }) })
    })
    expect(json('latency-window')).toEqual({ preset: '30d' })
    await set(router, 'latency-window', {
      preset: 'custom',
      from: '2026-03-01',
      to: '2026-03-31',
    })
    expect(router.state.location.search).toMatchObject({
      'w.latency.window': 'custom',
      'w.latency.window.from': '2026-03-01',
      'w.latency.window.to': '2026-03-31',
    })
    expect(router.state.location.search).not.toHaveProperty('from')
    await act(async () => {
      s.overview.widget.latency.window.clear()
      await router.load()
    })
    const search = router.state.location.search
    expect(search['w.latency.window']).toBeUndefined()
    expect(search['w.latency.window.from']).toBeUndefined()
    expect(search['w.latency.window.to']).toBeUndefined()
    expect(json('latency-window')).toEqual({ preset: '7d' })
    expect(sourceOf('latency-window')).toBe('inherited')
  })

  test("the global's own custom days never reach the card", async () => {
    await kindApp('/overview?window=custom&from=2026-01-01&to=2026-01-31')
    expect(json('latency-window')).toEqual({
      preset: 'custom',
      from: '2026-01-01',
      to: '2026-01-31',
    })
    expect(sourceOf('latency-window')).toBe('inherited')
  })

  test('Reset overrides reports one key per range and clears its three params', async () => {
    const { router } = await kindApp(
      '/overview?w.latency.window=custom&w.latency.window.from=2026-01-01&w.latency.window.to=2026-01-31&w.trend.window=7d',
    )
    expect(text('reset')).toBe('w.trend.window,w.latency.window')
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[data-testid="reset"]')?.click()
      await router.load()
    })
    const search = router.state.location.search
    expect(search['w.latency.window']).toBeUndefined()
    expect(search['w.latency.window.from']).toBeUndefined()
    expect(search['w.latency.window.to']).toBeUndefined()
    expect(search['w.trend.window']).toBeUndefined()
    expect(text('reset')).toBe('')
  })
})

describe('a multi owned by the card', () => {
  test('reads its fallback, a selection and an explicit empty selection', async () => {
    await kindApp('/overview')
    expect(json('trend-regions')).toEqual(['eu'])
    expect(sourceOf('trend-regions')).toBe('own')
    cleanup()
    await kindApp('/overview?w.trend.regions=us')
    expect(json('trend-regions')).toEqual(['us'])
    expect(sourceOf('trend-regions')).toBe('own')
    cleanup()
    await kindApp('/overview?w.trend.regions=')
    expect(json('trend-regions')).toEqual([])
    expect(sourceOf('trend-regions')).toBe('own')
  })

  test('round-trips a selection through its own key, then clear() unsets it', async () => {
    const { s, router, entries } = await kindApp('/overview')
    await set(router, 'trend-regions', ['us', 'eu'])
    expect(router.state.location.search['w.trend.regions']).toEqual(['eu', 'us'])
    expect(json('trend-regions')).toEqual(['eu', 'us'])
    expect(router.state.location.search).not.toHaveProperty('regions')
    await set(router, 'trend-regions', [])
    expect(json('trend-regions')).toEqual([])
    expect(sourceOf('trend-regions')).toBe('own')
    await act(async () => {
      s.overview.widget.trend.regions.clear()
      await router.load()
    })
    expect(router.state.location.search['w.trend.regions']).toBeUndefined()
    expect(json('trend-regions')).toEqual(['eu'])
    expect(entries()).toBe(1)
  })

  test('link() writes the selection under its key', async () => {
    const { s } = await kindApp('/overview')
    expect(s.overview.widget.trend.regions.link(['us'])).toEqual({
      search: { 'w.trend.regions': ['us'] },
      replace: true,
      resetScroll: false,
    })
  })
})

describe('a multi bound to a global', () => {
  test('inherits the global, an override replaces it whole, clear() returns to it', async () => {
    const { s, router } = await kindApp('/overview?regions=eu,us')
    expect(json('latency-regions')).toEqual(['eu', 'us'])
    expect(sourceOf('latency-regions')).toBe('inherited')
    await set(router, 'latency-regions', ['ap'])
    expect(router.state.location.search).toMatchObject({ 'w.latency.regions': ['ap'] })
    expect(json('latency-regions')).toEqual(['ap'])
    expect(sourceOf('latency-regions')).toBe('override')
    await act(async () => {
      await router.navigate({ to: '.', search: (prev: object) => ({ ...prev, regions: 'us' }) })
    })
    expect(json('latency-regions')).toEqual(['ap'])
    await act(async () => {
      s.overview.widget.latency.regions.clear()
      await router.load()
    })
    expect(router.state.location.search['w.latency.regions']).toBeUndefined()
    expect(json('latency-regions')).toEqual(['us'])
    expect(sourceOf('latency-regions')).toBe('inherited')
  })

  test('an override equal to the global still pins', async () => {
    const { router } = await kindApp('/overview?regions=eu')
    await set(router, 'latency-regions', ['eu'])
    expect(router.state.location.search).toMatchObject({ 'w.latency.regions': ['eu'] })
    expect(sourceOf('latency-regions')).toBe('override')
  })
})
