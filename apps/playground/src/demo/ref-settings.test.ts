/**
 * The settings block's save: the saved choice stays the form's value when its parent renders again.
 */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BasaltProvider } from 'basalt-ui'
import { afterEach, expect, test } from 'bun:test'
import { createElement, useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import {
  SettingsPage,
  settingsControls,
} from '../../../../packages/basalt-ui/blocks/settings-page/SettingsPage'
import { SETTINGS_PAGE_WORDS } from '../../../../packages/basalt-ui/blocks/settings-page/words'

afterEach(cleanup)

let renderParent: () => void = () => undefined

function Parent(): ReactElement {
  const [, setCount] = useState(0)
  useEffect(() => {
    renderParent = () => setCount((count) => count + 1)
  }, [])
  return createElement(SettingsPage, { hash: '', words: { ...SETTINGS_PAGE_WORDS } })
}

const manual = (): HTMLElement =>
  screen.getByRole('radio', {
    name: new RegExp(`^${SETTINGS_PAGE_WORDS.reordering.policies.manual.label}`),
  })
const checked = (): string | null => manual().getAttribute('aria-checked')

test('a saved choice stays after a render of the parent', async () => {
  const root = createRootRoute({
    validateSearch: settingsControls.validateSearch,
    search: { middlewares: settingsControls.middlewares },
    component: Parent,
  })
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: ['/?section=reordering'] }),
  })
  await router.load()
  render(createElement(BasaltProvider, null, createElement(RouterProvider, { router } as never)))

  fireEvent.click(manual())
  expect(checked()).toBe('true')
  const save = screen.getByRole('button', { name: SETTINGS_PAGE_WORDS.save })
  fireEvent.click(save)
  // The footer hides itself once the save has re-based the form.
  await waitFor(() =>
    expect(save.closest('[data-slot="form-footer"]')?.hasAttribute('hidden')).toBe(true),
  )

  await act(async () => renderParent())
  await act(async () => renderParent())
  expect(checked()).toBe('true')
})
