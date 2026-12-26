/**
 * `RailBlock`: the rows, folds and rail projection of every block kind. happy-dom evaluates no
 * container query, so the collapsed-rail RULES are not testable here; what is testable is the DOM
 * they select against (`data-slot`, `data-rail`, the dot node, the named trigger) and the state
 * (persisted fold, handlers). A custom block must stay mounted whatever the rail width.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { ReactNode } from 'react'
import type { RailBlock } from '../contract'
import { projectRail } from '../core/projector'
import type { RailBlockRow } from '../core/projector'
import { RailBlockView } from './blocks'

afterEach(cleanup)
beforeEach(() => localStorage.clear())

const NO_STATE = { activeId: undefined, ancestorIds: new Set<string>() }

/** The projected row for one declared block, exactly as the rail receives it. */
function rowOf(block: RailBlock): RailBlockRow {
  const model = projectRail({
    nav: { sections: [] },
    state: NO_STATE,
    badges: {},
    blocks: [block],
  })
  const row = [...model.blocks.nav, ...model.blocks.bottom][0]
  if (row === undefined) throw new Error('expected one block row')
  return row
}

const mount = (block: RailBlock): ReturnType<typeof render> =>
  render(<RailBlockView row={rowOf(block)} />)

const Glyph = ({ className }: { className?: string }): ReactNode => (
  <svg data-testid="glyph" className={className} />
)

const railOf = (container: HTMLElement): string | null | undefined =>
  container.querySelector('[data-slot="shell-rail-block"]')?.getAttribute('data-rail')

describe('rail blocks: rendering per kind', () => {
  test("a 'progress' block renders its label, a percent and a Progress track", () => {
    const { container } = mount({ kind: 'progress', id: 'p', label: 'Quota', value: 0.7 })
    expect(screen.getByText('Quota')).toBeTruthy()
    expect(screen.getByText('70%')).toBeTruthy()
    expect(container.querySelector('[data-slot="progress"]')).not.toBeNull()
    expect(screen.getByRole('progressbar', { name: 'Quota' })).toBeTruthy()
  })

  test("a 'custom' block mounts render(box) verbatim", () => {
    const seen: unknown[] = []
    mount({
      kind: 'custom',
      id: 'tree',
      render: (box) => {
        seen.push(box)
        return <div data-testid="extra">Extra</div>
      },
    })
    expect(screen.getByTestId('extra')).toBeTruthy()
    expect(seen[0]).toMatchObject({ height: 32 })
    expect(['compact', 'medium', 'expanded']).toContain(
      (seen[0] as { sizeClass: string }).sizeClass,
    )
  })

  test('a custom block without a render function renders nothing and warns in dev', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = mount({ kind: 'custom', id: 'broken' } as unknown as RailBlock)
    expect(container.firstChild).toBeNull()
    expect(warn.mock.calls[0]?.[0]).toContain('[basalt] AppShell: custom block "broken"')
    warn.mockRestore()
  })
})

describe('rail blocks: placement', () => {
  test('a custom RailBlock with placement bottom sits at the rail foot', () => {
    const block: RailBlock = { kind: 'custom', id: 'x', placement: 'bottom', render: () => 'x' }
    const model = projectRail({
      nav: { sections: [] },
      state: NO_STATE,
      badges: {},
      blocks: [block],
    })
    expect(model.blocks.bottom.map((row) => row.id)).toEqual(['x'])
    expect(model.blocks.nav).toEqual([])
  })
})

describe('rail blocks: the collapsed rail', () => {
  test("a progress block is data-rail='ring'", () => {
    const { container } = mount({ kind: 'progress', id: 'p', label: 'Quota', value: 0.2 })
    expect(railOf(container)).toBe('ring')
  })

  test('an unnamed custom block is hidden in the rail yet stays mounted', () => {
    const { container } = mount({
      kind: 'custom',
      id: 'tree',
      render: () => <span data-testid="node">tree</span>,
    })
    expect(railOf(container)).toBe('hidden')
    expect(screen.getByTestId('node')).toBeTruthy()
  })

  test("a named custom block is data-rail='icon' with a trigger named by mobile.label", () => {
    const { container } = mount({
      kind: 'custom',
      id: 'tree',
      collapsed: { label: 'Albums', icon: Glyph },
      render: () => <span data-testid="node">tree</span>,
    })
    expect(railOf(container)).toBe('icon')
    expect(screen.getByRole('button', { name: 'Albums' }).getAttribute('aria-label')).toBe('Albums')
    expect(screen.getAllByTestId('node')).toHaveLength(1)
  })

  test('the named trigger opens the same node in a popover', async () => {
    mount({
      kind: 'custom',
      id: 'tree',
      collapsed: { label: 'Albums', icon: Glyph },
      render: () => <span data-testid="node">tree</span>,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Albums' }))
    await waitFor(() => expect(screen.getAllByTestId('node')).toHaveLength(2))
  })
})
