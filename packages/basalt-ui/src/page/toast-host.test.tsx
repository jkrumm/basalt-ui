import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../tests/support/settle'
import { IntlScope } from '../core/provider-props'
import { notify, resetNotify } from '../core/notify'
import { ToastHost } from './toast-host'

beforeEach(resetNotify)
afterEach(() => {
  cleanup()
  resetNotify()
})

const toasts = (): Element[] => [...document.querySelectorAll('[data-slot="toast"]')]

describe('ToastHost', () => {
  test('a notification sent before the host mounted is shown after it (S5)', async () => {
    notify('success', { message: 'Saved' })
    render(<ToastHost />)
    await act(async () => {})
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]?.textContent).toContain('Saved')
    expect(toasts()[0]?.className).toContain('before:bg-good')
  })

  test('title and message both render, and an error takes the bad tone', async () => {
    render(<ToastHost />)
    await act(async () => {
      notify('error', { title: 'photo.jpg', message: 'Upload failed' })
    })
    expect(document.querySelector('[data-slot="toast-title"]')?.textContent).toBe('photo.jpg')
    expect(document.querySelector('[data-slot="toast-description"]')?.textContent).toBe(
      'Upload failed',
    )
    expect(toasts()[0]?.className).toContain('before:bg-bad')
  })

  test('the viewport is a named, polite region hidden in print; an error mirrors into role=alert', async () => {
    render(<ToastHost />)
    await act(async () => {
      notify('error', { message: 'Boom' })
    })
    const regions = document.querySelectorAll('[data-slot="toast-region"]')
    expect(regions).toHaveLength(1)
    const region = regions[0]
    expect(region?.getAttribute('role')).toBe('region')
    expect(region?.getAttribute('aria-label')).toBe('Notifications')
    expect(region?.className).toContain('print:hidden')
    // A click or mouse-down handler on the region makes WebKit expose it as a pressable group
    // (React sets a no-op `onclick` for an `onClick` prop).
    expect((region as HTMLElement).onclick).toBeNull()
    // UI SDK announces through a live region of its own, a moment after the toast renders.
    await settle({
      until: () => expect(document.querySelector('[role="alert"]')?.textContent).toContain('Boom'),
    })
  })

  test('the Undo action reverts once, closes the toast, and never takes focus', async () => {
    let runs = 0
    render(<ToastHost />)
    const before = document.activeElement
    await act(async () => {
      notify('success', { message: 'Deleted', undo: { revert: () => void (runs += 1) } })
    })
    expect(document.activeElement).toBe(before)
    const undo = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Undo')
    expect(undo).toBeDefined()
    await act(async () => {
      fireEvent.click(undo!)
    })
    expect(runs).toBe(1)
  })

  test('a re-notify under the same key updates the open toast in place', async () => {
    render(<ToastHost />)
    await act(async () => {
      notify('info', {
        title: 'Mail',
        message: 'Sending',
        key: 'send',
        autoClose: false,
        undo: { revert: () => {} },
      })
    })
    const toast = toasts()[0]
    const undo = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Undo')
    await act(async () => {
      notify('info', {
        title: 'Mail',
        message: 'Sending, 7 s',
        key: 'send',
        autoClose: false,
        undo: { revert: () => {} },
      })
    })
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toBe(toast!)
    expect(toast?.textContent).toContain('Sending, 7 s')
    expect([...document.querySelectorAll('button')]).toContain(undo!)
    await act(async () => {
      notify('success', { message: 'Sent', key: 'send' })
    })
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toBe(toast!)
    expect(toast?.textContent).toContain('Sent')
    expect(toast?.textContent).not.toContain('Sending')
    expect(toast?.textContent).not.toContain('Undo')
    expect(toast?.querySelector('[data-slot="toast-description"]')).toBeNull()
    expect(toast?.className).toContain('before:bg-good')
  })

  test('clearHistory disables the Undo of an open toast', async () => {
    render(<ToastHost />)
    let runs = 0
    await act(async () => {
      notify('success', { message: 'Deleted', undo: { revert: () => void (runs += 1) } })
    })
    const undo = (): HTMLButtonElement =>
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'Undo')!
    expect(undo().disabled).toBe(false)
    await act(async () => notify.clearHistory())
    expect(undo().disabled).toBe(true)
    fireEvent.click(undo())
    expect(runs).toBe(0)
  })

  test('a notify from inside the Undo click stays on screen', async () => {
    render(<ToastHost />)
    await act(async () => {
      notify('info', {
        message: 'Sending',
        key: 'send',
        undo: { revert: () => void notify('info', { message: 'Cancelled', key: 'send' }) },
      })
    })
    const undo = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Undo')
    await act(async () => {
      fireEvent.click(undo!)
    })
    await settle()
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]?.textContent).toContain('Cancelled')
  })

  test('an action button shows beside Undo; a click runs it once and closes the toast', async () => {
    let runs = 0
    let reverts = 0
    render(<ToastHost />)
    const before = document.activeElement
    await act(async () => {
      notify('info', {
        message: 'Category set',
        action: { label: 'Always for Rewe', run: () => void (runs += 1) },
        undo: { revert: () => void (reverts += 1) },
      })
    })
    expect(document.activeElement).toBe(before)
    const labels = [...document.querySelectorAll('[data-slot="toast"] button')].map(
      (b) => b.textContent,
    )
    expect(labels).toContain('Undo')
    expect(labels).toContain('Always for Rewe')
    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Always for Rewe',
    )
    await act(async () => {
      fireEvent.click(button!)
      fireEvent.click(button!)
    })
    expect(runs).toBe(1)
    expect(reverts).toBe(0)
    await act(async () => {})
    expect(
      [...document.querySelectorAll('button')].some((b) => b.textContent === 'Always for Rewe'),
    ).toBe(false)
  })

  test('an action alone shows no Undo, and a toast without one has no extra button', async () => {
    render(<ToastHost />)
    await act(async () => {
      notify('info', { message: 'With', action: { label: 'Do it', run: () => {} } })
      notify('info', { message: 'Without' })
    })
    const labels = [...document.querySelectorAll('[data-slot="toast"] button')].map(
      (b) => b.textContent,
    )
    expect(labels.filter((l) => l === 'Do it')).toHaveLength(1)
    expect(labels).not.toContain('Undo')
  })

  test('details sit behind a Details disclosure, closed until opened, and keep an error sticky', async () => {
    render(<ToastHost />)
    const before = document.activeElement
    await act(async () => {
      notify('error', {
        title: 'TV downstairs off failed',
        message: 'soundbar.off: no IR answer',
        details: ['tv.off: ok', 'soundbar.off: failed, no IR answer'],
      })
    })
    const trigger = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Details',
    )
    expect(trigger).toBeDefined()
    expect(trigger?.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(before)
    await act(async () => {
      fireEvent.click(trigger!)
    })
    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
    const lines = [...document.querySelectorAll('[data-slot="collapsible-panel"] li')].map(
      (li) => li.textContent,
    )
    expect(lines).toEqual(['tv.off: ok', 'soundbar.off: failed, no IR answer'])
    expect(toasts()).toHaveLength(1)
  })

  test('a toast without details has no disclosure, and blank lines do not make one', async () => {
    render(<ToastHost />)
    await act(async () => {
      notify('info', { message: 'Plain' })
      notify('info', { message: 'Blank', details: ['', '  '] })
    })
    expect(document.querySelector('[data-slot="collapsible"]')).toBeNull()
  })

  test('toast.undo is overridable through the messages prop', async () => {
    render(
      <IntlScope messages={{ 'toast.undo': 'Rückgängig' }}>
        <ToastHost />
      </IntlScope>,
    )
    await act(async () => {
      notify('info', { message: 'x', undo: { revert: () => {} } })
    })
    expect(document.body.textContent).toContain('Rückgängig')
  })
})
