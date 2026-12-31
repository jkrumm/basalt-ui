/**
 * The scrollport joins the tab order only while its content overflows. happy-dom lays nothing out,
 * so the sizes are set on the element and each case changes the tree below a direct child.
 */
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { ShellMain } from './grid'

afterEach(cleanup)

function mount(): { main: HTMLElement; nested: HTMLElement; setHeight: (px: number) => void } {
  const { container } = render(
    <ShellMain>
      <div>
        <div data-testid="nested">
          <img alt="" />
        </div>
      </div>
    </ShellMain>,
  )
  const main = container.querySelector('main')
  const nested = container.querySelector<HTMLElement>('[data-testid=nested]')
  if (main === null || nested === null) throw new Error('ShellMain did not render')
  let height = 100
  Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 100 })
  Object.defineProperty(main, 'scrollHeight', { configurable: true, get: () => height })
  return { main, nested, setHeight: (px) => (height = px) }
}

describe('ShellMain tab stop', () => {
  test('content added deep below a direct child makes it a tab stop, and removed takes it back', async () => {
    const { main, nested, setHeight } = mount()
    expect(main.tabIndex).toBe(-1)
    setHeight(300)
    const row = nested.appendChild(document.createElement('p'))
    await waitFor(() => expect(main.tabIndex).toBe(0))
    setHeight(100)
    row.remove()
    await waitFor(() => expect(main.tabIndex).toBe(-1))
  })

  test('a nested style change is measured', async () => {
    const { main, nested, setHeight } = mount()
    setHeight(300)
    nested.style.height = '300px'
    await waitFor(() => expect(main.tabIndex).toBe(0))
  })

  test('typing that grows a field with no DOM write is measured', async () => {
    const { main, nested, setHeight } = mount()
    setHeight(300)
    nested.dispatchEvent(new Event('input', { bubbles: true }))
    await waitFor(() => expect(main.tabIndex).toBe(0))
  })

  test('an image that loads below a direct child is measured', async () => {
    const { main, nested, setHeight } = mount()
    const image = nested.querySelector('img')
    if (image === null) throw new Error('no image')
    setHeight(300)
    image.dispatchEvent(new Event('load'))
    await waitFor(() => expect(main.tabIndex).toBe(0))
  })
})
