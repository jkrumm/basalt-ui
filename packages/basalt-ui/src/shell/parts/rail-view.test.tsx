/**
 * A view's own rail state (`useRailView`): it holds the rail while mounted, keeps its own fold and
 * leaves the reader's alone. And the collapsed rail's tooltip says the count.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { settle } from '../../../tests/support/settle'
import { createNavRuntimeDouble } from '../core/nav-runtime'
import { projectRail } from '../core/projector'
import { RailViewProvider, useRailState, useRailView, useRailViews } from './grid'
import type { RailControl } from './grid'
import { RailRowView } from './rail-rows'
import { item, navOf, renderInRouter, section } from './rail-test-kit'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const stored = (key: string): unknown => JSON.parse(localStorage.getItem(`basalt:${key}`) ?? 'null')

let rail: RailControl
let open: (next: boolean) => void

function View(): null {
  useRailView({ id: 'editor', initial: 'collapsed' })
  return null
}

function Shell({ over = false }: { over?: boolean }) {
  const [viewing, setViewing] = useState(false)
  const views = useRailViews()
  rail = useRailState('rail', 'expanded', over, views.view)
  open = setViewing
  return <RailViewProvider value={views.claim}>{viewing && <View />}</RailViewProvider>
}

describe('useRailView', () => {
  test("the view folds the rail, keeps its own fold and gives the reader's back", () => {
    render(<Shell />)
    expect(rail.collapsed).toBe(false)
    act(() => open(true))
    expect(rail.collapsed).toBe(true)
    act(() => rail.toggle())
    expect(rail.collapsed).toBe(false)
    expect(stored('rail-view-editor')).toEqual({ v: 1, value: false })
    act(() => open(false))
    expect(rail.state).toBe('auto')
    expect(localStorage.getItem('basalt:rail')).toBeNull()
    act(() => rail.toggle())
    expect(rail.collapsed).toBe(true)
    act(() => open(true))
    expect(rail.collapsed).toBe(false)
    expect(stored('rail')).toEqual({ v: 1, value: true })
  })

  test('no effect on a rail that opens over the page', () => {
    render(<Shell over />)
    act(() => open(true))
    act(() => rail.toggle())
    expect(localStorage.getItem('basalt:rail-view-editor')).toBeNull()
  })

  test('outside AppShell it does nothing', () => {
    expect(() => render(<View />)).not.toThrow()
  })
})

describe('collapsed tooltip', () => {
  test('holds the count, as the accessible name does', async () => {
    const nav = navOf(section('main', [item('inbox', 'Inbox')]))
    const model = projectRail({
      nav,
      state: createNavRuntimeDouble(nav).getState(),
      badges: { inbox: { count: 12 } },
    })
    await renderInRouter(<RailRowView row={model.sections[0]!.rows[0]!} />, true)
    const link = screen.getByRole('link', { name: 'Inbox, 12' })
    Object.defineProperty(link, 'matches', {
      configurable: true,
      value: (selector: string) => selector === ':focus-visible',
    })
    fireEvent.keyDown(document.body, { key: 'Tab' })
    act(() => link.focus())
    await settle({
      until: () =>
        expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toBe(
          'Inbox, 12',
        ),
    })
  })
})
