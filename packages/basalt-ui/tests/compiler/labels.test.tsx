/**
 * Lazy labels under the React Compiler (the method of `handles.test.tsx`). `labels.fixture.tsx` is
 * built with babel-plugin-react-compiler 1.0.0 on and off and mounted under a memory router; a press
 * switches the provider's locale, and without a reload the nav, a command, a control option and a
 * column header read the new language.
 */
import { afterAll, afterEach, describe, expect, test } from 'bun:test'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { transformAsync } from '@babel/core'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import reactCompiler from 'babel-plugin-react-compiler'
import { createElement } from 'react'
import { resetControlsOwnersForTests } from '../../src/router/controls/define'

type Fixture = typeof import('./labels.fixture')
type Build = 'on' | 'off'

const FIXTURE = join(import.meta.dir, 'labels.fixture.tsx')
const SOURCE = readFileSync(FIXTURE, 'utf8')
const written: string[] = []

async function build(kind: Build): Promise<{ code: string; mod: Fixture }> {
  resetControlsOwnersForTests()
  const source = SOURCE.replace("const ID = 'labels-fixture'", `const ID = 'labels-${kind}'`)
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
  const path = join(import.meta.dir, `labels.fixture.build-${kind}.tsx`)
  writeFileSync(path, code)
  written.push(path)
  return { code, mod: (await import(path)) as Fixture }
}

async function mount(mod: Fixture): Promise<void> {
  const root = createRootRoute({ component: mod.Shell })
  const router = createRouter({
    routeTree: root.addChildren([createRoute({ getParentRoute: () => root, path: '/' })]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(createElement(mod.Root, null, createElement(RouterProvider as never, { router })))
}

const body = (): string => document.body.textContent ?? ''
const railRow = (): string =>
  document.querySelector('[data-slot="shell-rail"] a[href="/"]')?.textContent ?? '(missing)'
const header = (): string =>
  document.querySelector('thead th[data-col="name"]')?.textContent ?? '(missing)'

afterEach(cleanup)
afterAll(() => {
  for (const path of written) rmSync(path, { force: true })
})

describe.each(['on', 'off'] as const)('compiler %s: a language switch relabels', (kind) => {
  test('the nav, a command, a control option and a column header, without a reload', async () => {
    const { code, mod } = await build(kind)
    const caches = code.match(/= _c\(\d+\)/g)?.length ?? 0
    expect(caches > 0).toBe(kind === 'on')

    await mount(mod)
    await waitFor(() => expect(railRow()).toContain('Runs'))
    expect(header()).toContain('Name')
    // The palette's list loads on its first opening.
    await waitFor(() => expect(body()).toContain('Start run'))
    expect(body()).toContain('Week')
    expect(body()).toContain('Month')

    await act(async () => {
      fireEvent.click(document.querySelector('[data-kind="switch"]') as Element)
    })
    await waitFor(() => expect(railRow()).toContain('Läufe'))
    expect(header()).toContain('Benennung')
    expect(body()).toContain('Lauf starten')
    expect(body()).toContain('Woche')
    expect(body()).toContain('Monat')
    expect(body()).not.toContain('Start run')
    expect(header()).not.toContain('Name')
  })
})
