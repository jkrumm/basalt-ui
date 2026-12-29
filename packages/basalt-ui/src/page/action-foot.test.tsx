import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import type { Action } from '../core/action'
import { ActionFoot } from './action-foot'

afterEach(cleanup)

type Change = { state: 'queued' | 'building' }

describe('ActionFoot', () => {
  const run = mock<(change: Change) => void>()
  const acts: readonly Action<Change>[] = [
    {
      id: 'build',
      label: 'Build it next',
      enabled: (change) => change.state === 'queued' || 'It is already being built',
      run,
    },
    { id: 'stop', label: 'Stop', run },
  ]

  test('the main act runs, and the others stand behind the menu', async () => {
    render(<ActionFoot actions={acts} record={{ state: 'queued' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Build it next' }))
    expect(run).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Stop' })).not.toBeNull())
    expect(screen.queryByRole('menuitem', { name: 'Build it next' })).toBeNull()
  })

  test('a main act with a reason stays focusable, described by it, and does nothing', () => {
    run.mockClear()
    render(<ActionFoot actions={acts} record={{ state: 'building' }} />)
    const main = screen.getByRole('button', { name: 'Build it next' })
    expect(main.getAttribute('aria-disabled')).toBe('true')
    const why = document.getElementById(main.getAttribute('aria-describedby') ?? '')
    expect(why?.textContent).toBe('It is already being built')
    main.focus()
    expect(document.activeElement).toBe(main)
    fireEvent.click(main)
    expect(run).not.toHaveBeenCalled()
  })
})
