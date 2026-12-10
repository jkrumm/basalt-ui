/**
 * `DocumentViewer` over a fake pdf.js: the bar, the jump, the zoom steps, the picture arm, the failed
 * engine, the controlled page and the server render. `./pdfjs-peer` is mocked; `mock.module` is
 * process-global, so the real module is put back in `afterAll`.
 */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import type { PdfjsModule } from './pdfjs-peer'

// A SNAPSHOT: the namespace object is live, so restoring from it would restore the mock.
const real = { ...(await import('./pdfjs-peer')) }

const page = {
  getViewport: ({ scale }: { scale: number }) => ({ width: 100 * scale, height: 140 * scale }),
  render: () => ({ promise: Promise.resolve(), cancel: () => undefined }),
}
const fake = {
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: () => ({
    promise: Promise.resolve({ numPages: 5, getPage: () => Promise.resolve(page) }),
    destroy: () => Promise.resolve(),
  }),
} as unknown as PdfjsModule

const load = mock((): Promise<PdfjsModule | null> => Promise.resolve(fake))
mock.module('./pdfjs-peer', () => ({ ...real, loadPdfjs: load }))
const { DocumentViewer } = await import('./document-viewer')

beforeEach(() => {
  load.mockImplementation(() => Promise.resolve(fake))
  load.mockClear()
})
afterEach(cleanup)
afterAll(() => {
  mock.module('./pdfjs-peer', () => real)
})

const pdf = new Blob(['%PDF'], { type: 'application/pdf' })
const urls = { workerSrc: '/worker.mjs', assetsUrl: '/pdfjs/' }

const input = (view: ReturnType<typeof render>, name: string): HTMLInputElement =>
  view.getByRole('spinbutton', { name }) as HTMLInputElement
const button = (view: ReturnType<typeof render>, name: string): HTMLButtonElement =>
  view.getByRole('button', { name }) as HTMLButtonElement
const pages = (view: ReturnType<typeof render>): HTMLElement[] => [
  ...view.container.querySelectorAll<HTMLElement>('[data-slot="document-viewer-page"]'),
]
const ready = (view: ReturnType<typeof render>): Promise<void> =>
  waitFor(() => expect(pages(view)).toHaveLength(5))

/**
 * Gives page `n` a place 200 px per page down, which the test DOM does not lay out. The place moves
 * with the box's scroll, as in a browser: the effect that opens a later page may run after this.
 */
function layOut(view: ReturnType<typeof render>): void {
  const box = pages(view)[0]?.closest<HTMLElement>('[tabindex]')
  pages(view).forEach((node, index) => {
    node.getBoundingClientRect = () => ({ top: index * 200 - (box?.scrollTop ?? 0) }) as DOMRect
  })
}

describe('DocumentViewer', () => {
  test('the bar reads 1 of 5 and next reports page 2', async () => {
    const onPageChange = mock((_page: number) => undefined)
    const view = render(
      <DocumentViewer blob={pdf} title="Invoice" {...urls} onPageChange={onPageChange} />,
    )
    await ready(view)
    expect(input(view, '1 of 5').value).toBe('1')
    expect(view.getByRole('img', { name: 'Invoice, 2 of 5' })).toBeTruthy()
    expect(button(view, 'Previous').disabled).toBe(true)
    fireEvent.click(button(view, 'Next'))
    expect(onPageChange.mock.calls).toEqual([[2]])
    expect(input(view, '2 of 5').value).toBe('2')
  })

  test('a typed 4 jumps to page 4 and scrolls it into view', async () => {
    const onPageChange = mock((_page: number) => undefined)
    const view = render(
      <DocumentViewer blob={pdf} title="Invoice" {...urls} onPageChange={onPageChange} />,
    )
    await ready(view)
    layOut(view)
    const scroll = spyOn(HTMLElement.prototype, 'scrollTo')
    fireEvent.change(input(view, '1 of 5'), { target: { value: '4' } })
    expect(onPageChange).not.toHaveBeenCalled()
    fireEvent.keyDown(input(view, '1 of 5'), { key: 'Enter' })
    expect(onPageChange.mock.calls).toEqual([[4]])
    expect(scroll.mock.calls.at(-1) as unknown[]).toEqual([{ top: 600 }])
    expect(input(view, '4 of 5').value).toBe('4')
    scroll.mockRestore()
  })

  test('zoom in steps 100 % to 150 % and stops at 300 %, zoom out stops at 50 %', async () => {
    const view = render(<DocumentViewer blob={pdf} title="Invoice" {...urls} />)
    await ready(view)
    const width = (): string => pages(view)[0]?.style.width ?? ''
    expect(view.getByText('100%')).toBeTruthy()
    fireEvent.click(button(view, 'Zoom in'))
    expect(view.getByText('150%')).toBeTruthy()
    expect(width()).toBe('150%')
    fireEvent.click(button(view, 'Zoom in'))
    fireEvent.click(button(view, 'Zoom in'))
    expect(view.getByText('300%')).toBeTruthy()
    expect(button(view, 'Zoom in').disabled).toBe(true)
    for (let step = 0; step < 5; step++) fireEvent.click(button(view, 'Zoom out'))
    expect(view.getByText('50%')).toBeTruthy()
    expect(width()).toBe('50%')
    expect(button(view, 'Zoom out').disabled).toBe(true)
  })

  test('an image blob draws one img named by the title and no bar buttons for pages', async () => {
    const revoke = spyOn(URL, 'revokeObjectURL')
    const view = render(
      <DocumentViewer blob={new Blob(['x'], { type: 'image/png' })} title="Receipt" />,
    )
    const image = await view.findByRole('img', { name: 'Receipt' })
    expect(view.container.querySelectorAll('img')).toHaveLength(1)
    expect(view.queryByRole('button', { name: 'Previous' })).toBeNull()
    expect(view.queryByRole('button', { name: 'Next' })).toBeNull()
    expect(view.queryByRole('spinbutton')).toBeNull()
    expect(button(view, 'Zoom in').disabled).toBe(false)
    expect(load).not.toHaveBeenCalled()
    const url = image.getAttribute('src') ?? ''
    view.unmount()
    expect(revoke.mock.calls).toEqual([[url]])
    revoke.mockRestore()
  })

  test('a loader that returns null shows the default error text', async () => {
    load.mockImplementation(() => Promise.resolve(null))
    const view = render(<DocumentViewer blob={pdf} title="Invoice" {...urls} />)
    expect(await view.findByText('Could not load this. The request failed.')).toBeTruthy()
    expect(pages(view)).toHaveLength(0)
    expect(button(view, 'Next').disabled).toBe(true)
    expect(button(view, 'Zoom in').disabled).toBe(true)
  })

  test('a controlled page follows the prop', async () => {
    const onPageChange = mock((_page: number) => undefined)
    const at = (page: number) => (
      <DocumentViewer
        blob={pdf}
        title="Invoice"
        {...urls}
        page={page}
        onPageChange={onPageChange}
      />
    )
    const view = render(at(3))
    await ready(view)
    expect(input(view, '3 of 5').value).toBe('3')
    layOut(view)
    const scroll = spyOn(HTMLElement.prototype, 'scrollTo')
    view.rerender(at(5))
    expect(input(view, '5 of 5').value).toBe('5')
    expect(scroll.mock.calls.at(-1) as unknown[]).toEqual([{ top: 800 }])
    // The parent holds the page: a step reports and changes nothing until the prop does.
    fireEvent.click(button(view, 'Previous'))
    expect(onPageChange.mock.calls).toEqual([[4]])
    expect(input(view, '5 of 5').value).toBe('5')
    scroll.mockRestore()
  })

  test('the page follows the scroll, also when a page is far larger than the view', async () => {
    const onPageChange = mock((_page: number) => undefined)
    const view = render(
      <DocumentViewer blob={pdf} title="Invoice" {...urls} onPageChange={onPageChange} />,
    )
    await ready(view)
    const box = pages(view)[0]?.closest('[tabindex]') as HTMLElement
    const rect = (top: number, height: number) => ({ top, height, bottom: top + height }) as DOMRect
    box.getBoundingClientRect = () => rect(0, 100)
    // 3000 px pages in a 100 px view, scrolled so page 4 starts 40 px down.
    pages(view).forEach((node, index) => {
      node.getBoundingClientRect = () => rect((index - 3) * 3000 + 40, 3000)
    })
    fireEvent.scroll(box)
    expect(onPageChange.mock.calls).toEqual([[4]])
    expect(input(view, '4 of 5').value).toBe('4')
  })

  test('a blob shown again is opened again, never the destroyed document', async () => {
    const picture = new Blob(['x'], { type: 'image/png' })
    const at = (blob: Blob) => <DocumentViewer blob={blob} title="Invoice" {...urls} />
    const view = render(at(pdf))
    await ready(view)
    view.rerender(at(picture))
    view.rerender(at(pdf))
    expect(view.getByRole('status', { name: 'Loading…' })).toBeTruthy()
    await ready(view)
    expect(load).toHaveBeenCalledTimes(2)
  })

  test('the server render draws the skeleton and imports nothing', () => {
    const html = renderToString(<DocumentViewer blob={pdf} title="Invoice" {...urls} />)
    expect(html).toContain('aria-label="Loading…"')
    expect(html).toContain('data-slot="skeleton"')
    expect(html).not.toContain('<canvas')
    expect(load).not.toHaveBeenCalled()
  })
})
