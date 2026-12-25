/**
 * A rail block at the top (`placement: 'top'`) and one that is a link (`href`): where it stands, what
 * the collapsed rail keeps of it, the order of several, and the dev warning for a control inside a
 * link. happy-dom measures nothing, so "it stays" is that the block is outside the scroll region.
 */
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { RailBlock } from '../contract'
import { createNavRuntimeDouble } from '../core/nav-runtime'
import type { NavRuntime } from '../core/nav-runtime'
import { Rail } from './rail'
import { item, navOf, renderInRouter, section } from './rail-test-kit'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const NAV = navOf(
  section(
    'main',
    Array.from({ length: 40 }, (_, i) => item(`p${i}`, `Page ${i}`)),
  ),
)

const Glyph = () => <svg />

const block = (
  id: string,
  extra: Partial<Extract<RailBlock, { kind: 'custom' }>> = {},
): RailBlock => ({
  kind: 'custom',
  id,
  placement: 'top',
  render: () => <span>{`body ${id}`}</span>,
  ...extra,
})

const renderRail = (blocks: readonly RailBlock[], collapsed = false) =>
  renderInRouter(
    <Rail
      runtime={createNavRuntimeDouble(NAV, 'p0') as NavRuntime}
      brand={{ name: 'Argo' }}
      badges={undefined}
      blocks={blocks}
      settings={undefined}
      account={undefined}
      search={{ onOpen: () => {} }}
    />,
    collapsed,
  )

const slot = (name: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`)

describe('a rail block at the top', () => {
  test('stands above the search row and the sections, outside the scroll region', async () => {
    await renderRail([block('state')])
    const top = slot('shell-rail-top')!
    const viewport = slot('shell-rail-viewport')!
    expect(top.textContent).toBe('body state')
    expect(viewport.contains(top)).toBe(false)
    expect(top.compareDocumentPosition(viewport) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(viewport.querySelectorAll('[data-slot="shell-rail-row"]')).toHaveLength(40)
  })

  test('several keep the order given', async () => {
    await renderRail([block('one'), block('two', { placement: 'nav' }), block('three')])
    expect(slot('shell-rail-top')!.textContent).toBe('body onebody three')
  })

  test('a rail without one has no top cell', async () => {
    await renderRail([block('two', { placement: 'nav' })])
    expect(slot('shell-rail-top')).toBeNull()
  })

  test('collapsed: an icon with its label and the status dot opens it', async () => {
    await renderRail(
      [block('rec', { collapsed: { label: 'Recording', icon: Glyph, dot: 'bad' } })],
      true,
    )
    const trigger = screen.getByRole('button', { name: 'Recording' })
    expect(
      trigger.querySelector('[data-slot="shell-rail-block-dot"]')?.getAttribute('data-tone'),
    ).toBe('bad')
    fireEvent.click(trigger)
    await waitFor(() => expect(slot('popover-content')?.textContent).toBe('body rec'))
  })
})

describe('a rail block that is a link', () => {
  test('the whole block is one link with the focus ring and its current state', async () => {
    await renderRail([block('live', { href: 'https://example.com/live', current: true })])
    const link = screen.getByRole('link', { name: 'body live' })
    expect(link.getAttribute('data-slot')).toBe('shell-rail-block-link')
    expect(link.getAttribute('href')).toBe('https://example.com/live')
    expect(link.getAttribute('aria-current')).toBe('page')
    expect(link.className).toContain('focus-ring')
  })

  test('a dev warning names a control inside it', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await renderRail([
        block('live', {
          href: '#live',
          render: () => <button type="button">Stop</button>,
        }),
      ])
      expect(warn.mock.calls.flat().join(' ')).toContain('rail block "live"')
      expect(warn.mock.calls.flat().join(' ')).toContain('<button>')
    } finally {
      warn.mockRestore()
    }
  })
})
