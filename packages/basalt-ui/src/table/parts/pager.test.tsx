/**
 * `TablePager` and the tier attributes: what jsdom can hold. Server HTML equals the hydrated tree at
 * each tier (the tier is chosen by CSS from attributes in the markup, so SSR is the table at every
 * width), the pager keeps the current size, and a card is not a second tree.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { ReactElement } from 'react'
import type { UseDataTable } from '../contract'
import { col } from '../core/kinds'
import { DataTable } from './data-table'
import { IntlScope } from '../../core/provider-props'
import { pageSizeOptions, pageWindow } from './pager'
import { useDataTable } from '../use-data-table'

type Row = { id: string; name: string; qty: number }
const ROWS: Row[] = Array.from({ length: 5 }, (_, i) => ({ id: `r${i}`, name: `n${i}`, qty: i }))

function Subject(options: Partial<UseDataTable<Row>>): ReactElement {
  const c = col<Row>()
  const t = useDataTable<Row>({
    id: 'p',
    label: 'Rows',
    columns: [c.entity('name'), c.number('qty', { priority: 3 })],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    ...options,
  } as UseDataTable<Row>)
  return <DataTable table={t} />
}

/** Generated ids differ after mount: compare markup, not ids. */
const withoutIds = (markup: string): string =>
  markup.replaceAll(/ (id|for|aria-labelledby|aria-controls|aria-describedby)="[^"]*"/g, '')

afterEach(cleanup)

describe('tier attributes', () => {
  const tiers: [string, Partial<UseDataTable<Row>>, string, string][] = [
    ['full and reduced (cards, default)', {}, 'cards', '480'],
    ['card (wide)', { cardsBelow: 'wide' }, 'cards', '800'],
    ['card (always)', { cardsBelow: 'always' }, 'cards', 'always'],
    ['scroll', { phone: 'scroll' }, 'scroll', '480'],
  ]
  for (const [name, options, phone, below] of tiers) {
    test(`${name}: attributes are in the server HTML and hydration adopts it`, async () => {
      const html = renderToString(<Subject {...options} />)
      expect(html).toContain(`data-phone="${phone}"`)
      expect(html).toContain(`data-below="${below}"`)
      expect(html).not.toContain('data-slot="table-card"')
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const errors: unknown[] = []
      const spy = spyOn(console, 'error').mockImplementation((...a: unknown[]) => {
        errors.push(a.map(String).join(' '))
      })
      let root: ReturnType<typeof hydrateRoot> | undefined
      await act(async () => {
        root = hydrateRoot(container, <Subject {...options} />, {
          onRecoverableError: (e) => errors.push(e),
        })
      })
      spy.mockRestore()
      expect(errors).toEqual([])
      // Compare as parsed DOM: the server serialises void tags with a slash, innerHTML does not.
      const server = document.createElement('div')
      server.innerHTML = html
      expect(withoutIds(container.innerHTML)).toBe(withoutIds(server.innerHTML))
      await act(async () => root?.unmount())
      container.remove()
    })
  }
})

describe('TablePager', () => {
  test('writes page numbers and sizes as the locale does; the values stay plain numbers', () => {
    const { container } = render(
      <IntlScope locale="de">
        <Subject
          mode={{ kind: 'server', rowCount: 30_000, onRequest: () => {} } as never}
          pageSizes={[1, 1000]}
        />
      </IntlScope>,
    )
    const last = screen.getByRole('button', { name: 'Page 1.200' })
    expect(last.textContent).toBe('1.200')
    const sizes = [...container.querySelectorAll('[data-slot="table-pager"] option')].map((o) => [
      o.getAttribute('value'),
      o.textContent,
    ])
    expect(sizes).toContainEqual(['1000', '1.000'])
  })

  test('the current size is always an option, ascending', () => {
    const sizes = [10, 25, 50, 100]
    expect(pageSizeOptions(7, sizes)).toEqual([7, 10, 25, 50, 100])
    expect(pageSizeOptions(25, sizes)).toEqual([10, 25, 50, 100])
    expect(pageSizeOptions(20, [5, 20])).toEqual([5, 20])
  })

  test('pageSizes replaces the default list; the current size joins it', () => {
    const defaults = render(<Subject pager="pages" />)
    const optionsOf = (c: HTMLElement) =>
      Array.from(c.querySelectorAll('select option')).map((o) => o.textContent)
    expect(optionsOf(defaults.container)).toEqual(['10', '25', '50', '100'])
    cleanup()
    const custom = render(<Subject pager="pages" pageSizes={[5, 15]} />)
    expect(optionsOf(custom.container)).toEqual(['5', '15', '25'])
  })

  test('the numbered window is at most seven slots, and holds the current page', () => {
    for (let last = 1; last <= 40; last++) {
      for (let page = 1; page <= last; page++) {
        const slots = pageWindow(page, last)
        expect(slots.length).toBeLessThanOrEqual(7)
        expect(slots).toContain(page)
        expect(slots).toContain(last)
      }
    }
  })

  test('numbering: one page, five pages, and twenty pages at the start, middle and end', () => {
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(pageWindow(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(pageWindow(1, 20)).toEqual([1, 2, 3, 4, 5, 'gap', 20])
    expect(pageWindow(5, 20)).toEqual([1, 'gap', 4, 5, 6, 'gap', 20])
    expect(pageWindow(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20])
    expect(pageWindow(16, 20)).toEqual([1, 'gap', 15, 16, 17, 'gap', 20])
    expect(pageWindow(20, 20)).toEqual([1, 'gap', 16, 17, 18, 19, 20])
  })

  test('without a count the window runs to the next page and no last page', () => {
    expect(pageWindow(1, undefined)).toEqual([1, 2])
    expect(pageWindow(6, undefined)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(pageWindow(9, undefined)).toEqual([1, 'gap', 6, 7, 8, 9, 10])
  })

  test('the current page is aria-current, the others are not; a number click sets the page', () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, name: `n${i}`, qty: i }))
    render(<Subject pager="pages" data={rows} />)
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '10' } })
    const page1 = screen.getByRole('button', { name: 'Page 1' })
    expect(page1.getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Page 2' }).getAttribute('aria-current')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Page 5' }))
    expect(screen.getByRole('button', { name: 'Page 5' }).getAttribute('aria-current')).toBe('page')
    expect(page1.getAttribute('aria-current')).toBeNull()
    expect(screen.getByText('41–50 of 200')).toBeTruthy()
  })

  test('a numbered pager shows its gaps as ellipses, not as buttons', () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, name: `n${i}`, qty: i }))
    const { container } = render(<Subject pager="pages" data={rows} />)
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '10' } })
    const pages = container.querySelector('[data-slot="table-pager-pages"]') as HTMLElement
    expect(pages.textContent).toBe('12345…20')
    expect(pages.querySelectorAll('button')).toHaveLength(6)
  })

  test('no pager when pager is none; a range label with pages', () => {
    const { container, rerender } = render(<Subject />)
    expect(container.querySelector('[data-slot="table-pager"]')).toBeNull()
    rerender(<Subject pager="pages" />)
    const pager = container.querySelector('[data-slot="table-pager"]') as HTMLElement
    expect(pager.textContent).toMatch(/1–5 of 5/)
  })

  test('the range label is empty while the table loads or holds no rows, never "No rows on this page"', () => {
    const loading = render(<Subject pager="pages" phase="loading" />)
    const range = (c: HTMLElement) =>
      c.querySelector('[data-slot="table-pager-range"]')?.textContent
    expect(range(loading.container)).toBe('')
    cleanup()
    const empty = render(<Subject pager="pages" data={[]} />)
    expect(range(empty.container)).toBe('')
    expect(empty.container.textContent).not.toContain('No rows on this page')
    cleanup()
    const ready = render(<Subject pager="pages" />)
    expect(range(ready.container)).toMatch(/1–5 of 5/)
  })

  test('next and previous write the page; the size select writes the size', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, name: `n${i}`, qty: i }))
    render(<Subject pager="pages" data={rows} />)
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '10' } })
    expect(screen.getByLabelText('Next page')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Next page'))
    expect((screen.getByLabelText('Previous page') as HTMLButtonElement).disabled).toBe(false)
  })

  test('a cursor table shows Load more', () => {
    let fetched = 0
    render(
      <Subject
        mode={{ kind: 'server', cursor: { hasNext: true, fetchNext: () => void fetched++ } }}
      />,
    )
    fireEvent.click(screen.getByText('Load more'))
    expect(fetched).toBe(1)
  })
})
