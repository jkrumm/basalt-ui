/**
 * `SiteSearch` against a fake Pagefind module: nothing is loaded before the reader reaches for it, the
 * shortcuts and the trigger open one dialog, and a search carries the typed term and the type filter.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, mock, spyOn, test } from 'bun:test'
import { SiteSearch } from './site-search'
import type { SiteSearchPagefind, SiteSearchProps } from './site-search'

const WORDS = {
  label: 'Search',
  placeholder: 'Search the site',
  closeLabel: 'Close search',
  allLabel: 'All',
  typeLabels: { docs: 'Docs', guide: 'Guides', article: 'Articles' },
  emptyLabel: 'No page matches.',
  resultsLabel: 'Results',
  loadingLabel: 'Searching',
  errorLabel: 'Search could not load.',
} satisfies SiteSearchProps

const hit = (name: string) => ({
  data: async () => ({
    url: `/docs/${name}/`,
    excerpt: `a <mark>rock</mark> &lt;${name}&gt;`,
    meta: { title: name },
    filters: { type: ['docs'] },
  }),
})

function fake() {
  const search = mock<SiteSearchPagefind['search']>(async () => ({
    results: Array.from({ length: 9 }, (_, index) => hit(`page-${index}`)),
  }))
  return { search, load: mock(async (): Promise<SiteSearchPagefind> => ({ search })) }
}

const trigger = (): HTMLElement => screen.getByRole('button', { name: 'Search' })
const field = (): HTMLInputElement => screen.getByRole('combobox')
const type = (value: string): void => void fireEvent.change(field(), { target: { value } })

describe('SiteSearch', () => {
  test('loads nothing on mount and once on focus', async () => {
    const { load } = fake()
    render(<SiteSearch {...WORDS} load={load} />)
    expect(trigger()).toBeDefined()
    expect(load).toHaveBeenCalledTimes(0)
    await act(async () => {
      fireEvent.focus(trigger())
      fireEvent.pointerEnter(trigger())
    })
    expect(load).toHaveBeenCalledTimes(1)
  })

  for (const [name, init] of [
    ['Cmd K', { key: 'k', metaKey: true }],
    ['Ctrl K', { key: 'k', ctrlKey: true }],
    ['/', { key: '/' }],
  ] as const) {
    test(`${name} opens one dialog, also with two copies on the page`, async () => {
      const { load } = fake()
      render(
        <>
          <SiteSearch {...WORDS} load={load} />
          <SiteSearch {...WORDS} load={load} />
        </>,
      )
      expect(screen.queryByRole('dialog')).toBeNull()
      await act(async () => void fireEvent.keyDown(document.body, init))
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
    })
  }

  test('leaves / to a text field', () => {
    render(
      <>
        <input aria-label="Name" />
        <SiteSearch {...WORDS} load={fake().load} />
      </>,
    )
    fireEvent.keyDown(screen.getByRole('textbox'), { key: '/' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('searches the typed term, then the chosen type, and shows eight results', async () => {
    const { load, search } = fake()
    render(<SiteSearch {...WORDS} load={load} />)
    fireEvent.click(trigger())
    type('rock')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8))
    expect(search).toHaveBeenLastCalledWith('rock', undefined)
    expect(screen.getAllByRole('option')[0]?.textContent).toContain('a rock <page-0>')
    fireEvent.click(screen.getByRole('button', { name: 'Docs' }))
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith('rock', { filters: { type: ['docs'] } }),
    )
  })

  test('ArrowDown moves the active row', async () => {
    render(<SiteSearch {...WORDS} load={fake().load} />)
    fireEvent.click(trigger())
    type('rock')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8))
    const first = field().getAttribute('aria-activedescendant')
    expect(first).toBe(screen.getAllByRole('option')[0]?.id ?? '')
    fireEvent.keyDown(field(), { key: 'ArrowDown' })
    expect(field().getAttribute('aria-activedescendant')).toBe(
      screen.getAllByRole('option')[1]?.id ?? '',
    )
  })

  test('Cmd Enter opens the active result in a new tab and leaves the palette', async () => {
    const open = spyOn(window, 'open').mockImplementation(() => null)
    render(<SiteSearch {...WORDS} load={fake().load} />)
    fireEvent.click(trigger())
    type('rock')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8))
    fireEvent.keyDown(field(), { key: 'Enter', metaKey: true })
    expect(open).toHaveBeenCalledWith('/docs/page-0/', '_blank', 'noopener')
    expect(screen.queryByRole('dialog')).not.toBeNull()
    open.mockRestore()
  })

  test('without load, imports the module at pagefindUrl', async () => {
    const module = 'export const search = async () => ({ results: [] })'
    render(
      <SiteSearch {...WORDS} pagefindUrl={`data:text/javascript,${encodeURIComponent(module)}`} />,
    )
    fireEvent.click(trigger())
    type('rock')
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(WORDS.emptyLabel))
  })

  test('Escape closes and the trigger has focus', async () => {
    render(<SiteSearch {...WORDS} load={fake().load} />)
    await act(async () => void fireEvent.keyDown(document.body, { key: 'k', metaKey: true }))
    await act(async () => void fireEvent.keyDown(field(), { key: 'Escape' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(trigger())
  })

  test('Escape focuses the copy the reader sees when a hidden one claimed the shortcut', async () => {
    const { load } = fake()
    render(
      <>
        <SiteSearch {...WORDS} load={load} />
        <SiteSearch {...WORDS} load={load} />
      </>,
    )
    const [hidden, shown] = screen.getAllByRole('button', { name: 'Search' })
    Object.assign(hidden as HTMLElement, { checkVisibility: () => false })
    await act(async () => void fireEvent.keyDown(document.body, { key: 'k', metaKey: true }))
    await act(async () => void fireEvent.keyDown(field(), { key: 'Escape' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(shown as HTMLElement)
  })

  test('a failed load shows the error and leaves the field usable', async () => {
    const load = mock(async (): Promise<SiteSearchPagefind> => {
      throw new Error('404')
    })
    render(<SiteSearch {...WORDS} load={load} />)
    fireEvent.click(trigger())
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(WORDS.errorLabel))
    type('rock')
    expect(field().value).toBe('rock')
    expect(field().disabled).toBe(false)
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(WORDS.errorLabel))
  })
})
