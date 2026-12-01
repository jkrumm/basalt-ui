/**
 * State handles under the React Compiler. `handles.fixture.tsx` is built twice with Babel, once
 * through babel-plugin-react-compiler 1.0.0 (target 19, every bail-out an error) and once without,
 * and each build is mounted under a memory router and a QueryClient. Every reader must follow a
 * change of its handle in both builds. A third build renames the method reads back to `use()` and
 * shows what the rename prevents: the compiler caches the call, so the next render skips the hook
 * inside it and React refuses the render.
 */
import { afterAll, afterEach, describe, expect, test } from 'bun:test'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { transformAsync } from '@babel/core'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import reactCompiler from 'babel-plugin-react-compiler'
import { createElement } from 'react'
import type { ComponentType } from 'react'
import { createQueryClient } from '../../src/data/query-client'
import { resetControlsOwnersForTests } from '../../src/router/controls/define'

type Fixture = typeof import('./handles.fixture')
type Build = 'on' | 'off' | 'renamed'

const FIXTURE = join(import.meta.dir, 'handles.fixture.tsx')
const SOURCE = readFileSync(FIXTURE, 'utf8')
const written: string[] = []

async function build(kind: Build): Promise<{ code: string; mod: Fixture }> {
  // Each build defines its own global store over the same params.
  resetControlsOwnersForTests()
  let source = SOURCE.replace("const ID = 'compiler-fixture'", `const ID = 'compiler-${kind}'`)
  if (kind === 'renamed') source = source.replaceAll('.useValue()', '.use()')
  const out = await transformAsync(source, {
    filename: FIXTURE,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ['jsx', 'typescript'] },
    plugins:
      kind === 'off' ? [] : [[reactCompiler, { target: '19', panicThreshold: 'all_errors' }]],
  })
  const code = out?.code ?? ''
  // A sibling of the fixture, so its relative imports resolve; removed after the suite.
  const path = join(import.meta.dir, `handles.fixture.build-${kind}.tsx`)
  writeFileSync(path, code)
  written.push(path)
  return { code, mod: (await import(path)) as Fixture }
}

async function mount(mod: Fixture): Promise<{ navigate(o: object): Promise<void> }> {
  const readers: ComponentType[] = [
    mod.RoutedRead,
    mod.PersistedRead,
    mod.SyncedRead,
    mod.TableRead,
    mod.PanelRead,
    mod.PeekRead,
  ]
  const root = createRootRoute({
    validateSearch: mod.store.validateSearch as never,
    search: { middlewares: mod.store.middlewares as never },
    component: () =>
      createElement(
        'div',
        null,
        ...readers.map((reader) => createElement(reader, { key: reader.name })),
        createElement(mod.PropRead, { handle: mod.store.field.q }),
      ),
  })
  const create = createRouter as unknown as (o: object) => {
    load(): Promise<void>
    navigate(o: object): Promise<void>
  }
  const router = create({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root as never, path: '/' }),
    ] as never),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(
    createElement(
      QueryClientProvider,
      { client: createQueryClient() },
      createElement(RouterProvider as never, { router }),
    ),
  )
  return router
}

const text = (kind: string): string =>
  document.querySelector(`[data-kind="${kind}"]`)?.textContent ?? '(missing)'

afterEach(cleanup)
afterAll(() => {
  for (const path of written) rmSync(path, { force: true })
})

describe.each(['on', 'off'] as const)('compiler %s: every handle kind follows a change', (kind) => {
  test('routed field, persisted value, synced state, table state, panel width and peek', async () => {
    const { code, mod } = await build(kind)
    // The compiled build memoizes every reader; the other carries no memo cache at all.
    const caches = code.match(/= _c\(\d+\)/g)?.length ?? 0
    expect(caches).toBe(kind === 'on' ? 7 : 0)

    const router = await mount(mod)
    await waitFor(() => expect(text('routed')).toBe('a|a'))
    expect(text('persisted')).toBe('a|a')
    expect(text('table')).toBe('1')
    expect(text('panel')).toBe('default')
    expect(text('peek')).toBe('closed')
    expect(text('prop')).toBe('a')
    await waitFor(() => expect(text('synced')).toBe('a|a|a'))

    await act(() => router.navigate({ to: '/', search: { q: 'b', peek: 'issue/12' } }))
    await waitFor(() => expect(text('routed')).toBe('b|b'))
    expect(text('prop')).toBe('b')
    expect(text('peek')).toBe('12')

    act(() => mod.rail.set('b'))
    expect(text('persisted')).toBe('b|b')

    act(() => mod.width.set(320))
    expect(text('panel')).toBe('320')

    fireEvent.click(document.querySelector('[data-kind="table"]') as Element)
    expect(text('table')).toBe('2')

    fireEvent.click(document.querySelector('[data-kind="synced"]') as Element)
    await waitFor(() => expect(text('synced')).toBe('b|b|b'))
  })
})

test('a method read renamed back to use() breaks the compiled reader', async () => {
  const { mod } = await build('renamed')
  // The handle still answers to the old name, so only the compiler's view of the read differs.
  const legacy = mod.rail as typeof mod.rail & { use?: typeof mod.rail.useValue }
  legacy.use = mod.rail.useValue
  render(createElement(mod.PersistedRead))
  expect(text('persisted')).toBe('a|a')
  // The compiler cached `rail.use()` as a plain call: the next render skips the hook inside it.
  expect(() => act(() => mod.rail.set('b'))).toThrow(/Rendered fewer hooks/)
})
