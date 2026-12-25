/**
 * The script of `SiteSearch.astro` on the static button it wakes: the click and the shortcut draw one
 * palette with the button's words, and closing it gives the button back its focus.
 */
import { screen, waitFor } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'

const WORDS = {
  label: 'Search',
  placeholder: 'Search the site',
  closeLabel: 'Close search',
  allLabel: 'All',
  typeLabels: { docs: 'Docs' },
  emptyLabel: 'No page matches.',
  resultsLabel: 'Results',
  loadingLabel: 'Searching',
  errorLabel: 'Search could not load.',
  pagefindUrl: `data:text/javascript,${encodeURIComponent('export const search = async () => ({ results: [] })')}`,
}

const button = document.createElement('button')

beforeAll(async () => {
  // The script draws its own root, as in the browser: no `act` around it.
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false })
  button.dataset['slot'] = 'site-search'
  button.dataset['basaltSearch'] = JSON.stringify(WORDS)
  button.textContent = WORDS.label
  document.body.append(button)
  const { listenForSearch } = await import('./search-trigger.client')
  listenForSearch()
})
afterAll(() => button.remove())

const close = async (): Promise<void> => {
  screen.getByRole<HTMLDialogElement>('dialog').close()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

describe('SiteSearch.astro', () => {
  test('the shortcut passes over an island button, which carries no words', async () => {
    const island = document.createElement('button')
    island.dataset['slot'] = 'site-search'
    document.body.prepend(island)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1))
    await close()
    island.remove()
  })

  test('an import that fails shows the label, and the next click tries the import again', async () => {
    const { openSiteSearch: openReal } = await import('../search/open')
    let attempts = 0
    // The first call fails the way a chunk that did not arrive does. bun runs a factory when mock.module
    // is called, so a throw inside the factory would fail the test body, not the click.
    mock.module('../search/open', () => ({
      openSiteSearch: (...args: Parameters<typeof openReal>) => {
        attempts += 1
        if (attempts === 1) throw new Error('a chunk that did not arrive')
        return openReal(...args)
      },
    }))
    try {
      button.click()
      await waitFor(() => expect(screen.getByRole('dialog').textContent).toBe(WORDS.errorLabel))
      expect(screen.queryByRole('combobox')).toBeNull()
      // While it is open, the shortcut neither draws the palette nor tries the load again.
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
      expect(attempts).toBe(1)
      // A click on the message closes it, and the focus goes back to the button.
      screen.getByRole('dialog').click()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(document.activeElement).toBe(button)
      button.click()
      await waitFor(() => expect(screen.getByRole('combobox')).toBeDefined())
      expect(attempts).toBe(2)
      await close()
    } finally {
      mock.module('../search/open', () => ({ openSiteSearch: openReal }))
    }
  })

  for (const [name, open] of [
    ['a click', () => button.click()],
    [
      'Ctrl K',
      () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })),
    ],
    ['/', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))],
  ] as const) {
    test(`${name} draws one palette, and closing it focuses the button`, async () => {
      expect(screen.queryByRole('dialog')).toBeNull()
      open()
      await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1))
      expect(screen.getByRole('combobox').getAttribute('placeholder')).toBe(WORDS.placeholder)
      await close()
      expect(document.activeElement).toBe(button)
    })
  }
})
