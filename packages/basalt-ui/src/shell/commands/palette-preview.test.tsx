/**
 * `CommandPalette preview` and `mark`: the arrow keys change the pane while focus stays in the field,
 * and the typed words are marked. Geometry is the layout suite's.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, describe, expect, test } from 'bun:test'
import { Marked } from '../../core/marked'
import { CommandPalette } from './command-palette'
import type { CommandPaletteProps } from './command-palette'
import { defineCommands } from './define-commands'

type Happy = { happyDOM: { setViewport(size: { width: number; height: number }): void } }
const setViewport = (width: number): void =>
  (window as unknown as Happy).happyDOM.setViewport({ width, height: 800 })

const commands = defineCommands({})
const groups: NonNullable<CommandPaletteProps['groups']> = () => [
  {
    label: 'Documents',
    rows: [
      { id: 'a', title: 'Notes on the Tablet layout', detail: 'First passage', run: () => {} },
      { id: 'b', title: 'Tablet budget', detail: 'Second passage', run: () => {} },
    ],
  },
]

afterEach(() => {
  cleanup()
  setViewport(1024)
})

async function mount(props: Partial<CommandPaletteProps>): Promise<HTMLElement> {
  const root = createRootRoute({
    component: () => (
      <CommandPalette commands={commands} groups={groups} open present="popup" {...props} />
    ),
  })
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)
  return screen.findByRole('combobox')
}

const pane = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-slot="command-palette-preview"]')

describe('CommandPalette preview', () => {
  test('arrow keys change the preview and leave focus in the field', async () => {
    setViewport(1400)
    const input = await mount({ preview: (row) => <p>preview of {row.id}</p> })
    await waitFor(() => expect(pane()?.textContent).toBe('preview of a'))
    await waitFor(() => expect(document.activeElement).toBe(input))
    act(() => {
      fireEvent.keyDown(input, { key: 'ArrowDown' })
    })
    await waitFor(() => expect(pane()?.textContent).toBe('preview of b'))
    expect(document.activeElement).toBe(input)
  })

  test('the sheet and the dialog have one title', async () => {
    await mount({ present: 'popup' })
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeDefined()
    cleanup()
    await mount({ present: 'sheet' })
    expect(await screen.findByRole('dialog', { name: 'Search' })).toBeDefined()
  })

  test('below the expanded class the list stands alone', async () => {
    setViewport(1000)
    await mount({ preview: () => 'never' })
    expect(pane()).toBeNull()
  })

  test('marks the typed words in title and detail only with mark', async () => {
    const input = await mount({ mark: true })
    fireEvent.change(input, { target: { value: 'tablet passage' } })
    await waitFor(() =>
      expect([...document.querySelectorAll('mark')].map((node) => node.textContent)).toEqual([
        'Tablet',
        'passage',
        'Tablet',
        'passage',
      ]),
    )
  })

  test('Marked takes a query of regex signs as text', () => {
    render(<Marked text="a (b) c" query="(b)" />)
    expect(document.querySelector('mark')?.textContent).toBe('(b)')
  })
})
