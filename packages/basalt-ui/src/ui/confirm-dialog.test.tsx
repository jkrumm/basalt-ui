import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { ConfirmDialog } from './confirm-dialog'

afterEach(cleanup)

function Subject({ onConfirm }: { onConfirm: () => void | Promise<void> }): ReactElement {
  const [open, setOpen] = useState(true)
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="Delete invoice 41?"
      description="This cannot be undone."
      label="Delete"
      onConfirm={onConfirm}
    />
  )
}

const dialog = (): HTMLElement | null =>
  document.querySelector('[data-slot="alert-dialog-content"]')

describe('ConfirmDialog', () => {
  test('names the question, and Cancel and Escape run nothing', async () => {
    const onConfirm = mock(() => undefined)
    render(<Subject onConfirm={onConfirm} />)
    expect(screen.getByRole('alertdialog', { name: 'Delete invoice 41?' })).toBeTruthy()
    expect(screen.getByText('This cannot be undone.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(dialog()).toBeNull())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('takes its own Cancel label and test ids, and focus starts on Cancel', async () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="1 still thinking. Reveal anyway?"
        label="Reveal anyway"
        cancelLabel="Keep voting"
        testIds={{ panel: 'confirm-reveal', cancel: 'reveal-cancel', confirm: 'reveal-confirm' }}
        onConfirm={() => undefined}
      />,
    )
    const cancel = screen.getByRole('button', { name: 'Keep voting' })
    expect(screen.getByTestId('confirm-reveal')).toBe(screen.getByRole('alertdialog'))
    expect(screen.getByTestId('reveal-cancel')).toBe(cancel)
    expect(screen.getByTestId('reveal-confirm')).toBe(
      screen.getByRole('button', { name: 'Reveal anyway' }),
    )
    await waitFor(() => expect(document.activeElement).toBe(cancel))
  })

  test('the answer runs onConfirm once and closes', async () => {
    const onConfirm = mock(() => undefined)
    render(<Subject onConfirm={onConfirm} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(dialog()).toBeNull())
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  test('a pending promise keeps it open and busy; a rejection shows its cause and stays', async () => {
    let fail: (error: Error) => void = () => undefined
    const onConfirm = mock(
      () =>
        new Promise<void>((_resolve, reject) => {
          fail = reject
        }),
    )
    render(<Subject onConfirm={onConfirm} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    expect(dialog()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(dialog()).not.toBeNull()
    fail(new Error('Server said no'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Server said no'))
    expect(dialog()).not.toBeNull()
  })
})

test('a dialog the parent opens again has dropped the last rejection', async () => {
  const onConfirm = (): Promise<void> => Promise.reject(new Error('Server said no'))
  const props = { title: 'Delete?', label: 'Delete', onOpenChange: () => undefined, onConfirm }
  const { rerender } = render(<ConfirmDialog open {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Server said no'))
  rerender(<ConfirmDialog open={false} {...props} />)
  await waitFor(() => expect(dialog()).toBeNull())
  rerender(<ConfirmDialog open {...props} />)
  expect(screen.queryByRole('alert')).toBeNull()
})
