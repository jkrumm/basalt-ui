import { createToaster } from '@ui-sdk/react/toast'
import type { Toaster } from '@ui-sdk/react/toast'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement, ReactNode } from 'react'
import { IntlScope } from '../core/provider-props'
import { Toast, ToastClose, ToastDescription, ToastTitle, ToastViewport, toastParts } from './toast'

afterEach(cleanup)

function Stack(props: { toaster: Toaster<ReactNode>; tone?: 'good' | 'bad' }): ReactElement {
  return (
    <ToastViewport toaster={props.toaster}>
      {(toast) => (
        <Toast toast={toast} {...(props.tone === undefined ? {} : { tone: props.tone })}>
          <ToastTitle />
          <ToastDescription />
          <ToastClose />
        </Toast>
      )}
    </ToastViewport>
  )
}

async function show(
  wrap: (stack: ReactElement) => ReactElement = (s) => s,
  tone?: 'good' | 'bad',
): Promise<void> {
  const toaster = createToaster<ReactNode>()
  render(wrap(<Stack toaster={toaster} {...(tone === undefined ? {} : { tone })} />))
  await act(async () => {
    toaster('Saved', { description: 'Project renamed.' })
  })
}

describe('toast module', () => {
  test('the viewport is a labelled region and every slot is listed', async () => {
    await show()
    const region = document.querySelector('[data-slot="toast-region"]')
    expect(region?.getAttribute('data-name')).toBe('toast-viewport')
    expect(region?.getAttribute('aria-label')).toBe('Notifications')
    for (const el of document.querySelectorAll('[data-name^="toast"]')) {
      const name = el.getAttribute('data-name') as keyof typeof toastParts
      expect(el.getAttribute('data-slot')).toBe(toastParts[name])
    }
  })

  test('the toast carries its own title and description, and the tone picks the dot', async () => {
    await show((s) => s, 'bad')
    expect(document.querySelector('[data-slot="toast-title"]')?.textContent).toBe('Saved')
    expect(document.querySelector('[data-slot="toast-description"]')?.textContent).toBe(
      'Project renamed.',
    )
    expect(document.querySelector('[data-slot="toast"]')?.className).toContain('before:bg-bad')
  })

  test('toast.viewport and toast.dismiss come from the catalog and an override replaces them', async () => {
    await show()
    expect(document.querySelector('[data-slot="toast-close"]')?.getAttribute('aria-label')).toBe(
      'Dismiss',
    )
    cleanup()
    await show((stack) => (
      <IntlScope messages={{ 'toast.viewport': 'Hinweise', 'common.dismiss': 'Schließen' }}>
        {stack}
      </IntlScope>
    ))
    expect(document.querySelector('[data-slot="toast-region"]')?.getAttribute('aria-label')).toBe(
      'Hinweise',
    )
    expect(document.querySelector('[data-slot="toast-close"]')?.getAttribute('aria-label')).toBe(
      'Schließen',
    )
  })
})
