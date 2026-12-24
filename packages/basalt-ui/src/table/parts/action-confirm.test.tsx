/**
 * An action with `confirm` asks first on every door: the row's "..." menu, the bulk bar, the palette
 * and a chord (both read the live action a mounted table registers). `run` is called only once the
 * danger button is pressed; Escape and Cancel run nothing; an action without `confirm` runs at once.
 */
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import type { Action } from '../../core/action'
import { liveActions } from '../../core/live-actions'
import { settled } from '../../testing/settled'
import type { BulkTarget } from '../contract'
import { api } from '../invariants/api'
import { renderTable } from '../invariants/harness'
import type { Row } from '../invariants/harness'

afterEach(cleanup)

const c = api.col<Row>()
const confirm = { title: (row: Row) => `Delete ${row.name}?`, label: 'Delete' } as const

function setup(run: (row: Row) => void | Promise<void>) {
  const action: Action<Row> = {
    id: 'delete',
    label: 'Delete row',
    chord: 'Mod+Backspace',
    destructive: true,
    run,
    confirm,
  }
  const plain = mock((_row: Row) => undefined)
  return {
    action,
    plain,
    view: renderTable({
      columns: [c.text('name'), c.actions([action, { id: 'plain', label: 'Plain', run: plain }])],
    }),
  }
}

const dialog = (): HTMLElement | null =>
  document.querySelector('[data-slot="alert-dialog-content"]')
const answer = (): HTMLElement => screen.getByRole('button', { name: 'Delete' })
const firstRow = (container: HTMLElement): HTMLElement =>
  container.querySelector('tbody tr') as HTMLElement
const opener = (container: HTMLElement): HTMLElement =>
  container.querySelector('tbody [data-slot="table-actions"] button') as HTMLElement

describe('confirm on a row action', () => {
  test('the menu asks first and runs only after the danger button', async () => {
    const run = mock((_row: Row) => undefined)
    const { view } = setup(run)
    opener(view.container).focus()
    fireEvent.click(opener(view.container))
    await settled()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete row' }))
    await waitFor(() => expect(dialog()).not.toBeNull())
    expect(run).not.toHaveBeenCalled()
    expect(screen.getByText('Delete Project 10?')).toBeTruthy()
    fireEvent.click(answer())
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    expect(run.mock.calls[0]?.[0]?.id).toBe('a')
    await waitFor(() => expect(dialog()).toBeNull())
  })

  test('Cancel and Escape run nothing, and focus returns to the opener', async () => {
    const run = mock((_row: Row) => undefined)
    const { view } = setup(run)
    const button = opener(view.container)
    button.focus()
    fireEvent.click(button)
    await settled()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete row' }))
    await waitFor(() => expect(dialog()).not.toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(dialog()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(button))

    fireEvent.click(button)
    await settled()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete row' }))
    await waitFor(() => expect(dialog()).not.toBeNull())
    fireEvent.keyDown(dialog() as HTMLElement, { key: 'Escape' })
    await waitFor(() => expect(dialog()).toBeNull())
    expect(run).not.toHaveBeenCalled()
  })

  test('an action without confirm runs at once and loads no dialog', async () => {
    const { view, plain } = setup(() => undefined)
    fireEvent.click(opener(view.container))
    await settled()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Plain' }))
    await settled()
    expect(plain).toHaveBeenCalledTimes(1)
    expect(dialog()).toBeNull()
  })

  test('the palette and a chord ask first, on the row the reader was on', async () => {
    const run = mock((_row: Row) => undefined)
    const { view } = setup(run)
    const row = firstRow(view.container)
    row.focus()
    const live = liveActions().find((entry) => entry.id.endsWith(':delete'))
    expect(live?.chord).toBe('Mod+Backspace')
    live?.perform()
    await waitFor(() => expect(dialog()).not.toBeNull())
    expect(run).not.toHaveBeenCalled()
    fireEvent.keyDown(dialog() as HTMLElement, { key: 'Escape' })
    await waitFor(() => expect(dialog()).toBeNull())
    expect(run).not.toHaveBeenCalled()

    live?.perform()
    await waitFor(() => expect(dialog()).not.toBeNull())
    fireEvent.click(answer())
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    expect(run.mock.calls[0]?.[0]?.id).toBe('a')
  })

  test('a pending promise keeps the dialog open and busy; a rejection shows its cause', async () => {
    let settle: (error?: Error) => void = () => undefined
    const run = mock(
      (_row: Row) =>
        new Promise<void>((resolve, reject) => {
          settle = (error) => (error === undefined ? resolve() : reject(error))
        }),
    )
    const { view } = setup(run)
    firstRow(view.container).focus()
    liveActions()
      .find((entry) => entry.id.endsWith(':delete'))
      ?.perform()
    await waitFor(() => expect(dialog()).not.toBeNull())
    fireEvent.click(answer())
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    fireEvent.keyDown(dialog() as HTMLElement, { key: 'Escape' })
    await settled()
    expect(dialog()).not.toBeNull()
    settle(new Error('Server said no'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Server said no'))
    expect(dialog()).not.toBeNull()
    fireEvent.click(answer())
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2))
    settle()
    await waitFor(() => expect(dialog()).toBeNull())
  })
})

describe('confirm on a bulk action', () => {
  test('the bulk bar asks first', async () => {
    const run = mock((_target: BulkTarget<Row>) => undefined)
    const view = renderTable({
      selection: {
        bulk: [
          {
            id: 'delete',
            label: 'Delete rows',
            destructive: true,
            run,
            confirm: { title: 'Delete the rows?', label: 'Delete' },
          },
        ],
      },
    })
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select row' })[0] as HTMLElement)
    fireEvent.click(screen.getByRole('button', { name: 'Delete rows' }))
    await waitFor(() => expect(dialog()).not.toBeNull())
    expect(run).not.toHaveBeenCalled()
    fireEvent.click(answer())
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    expect(view.container).toBeTruthy()
  })
})
