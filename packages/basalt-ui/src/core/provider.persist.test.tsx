/**
 * `BasaltProvider persist`: `false` stamps `data-theme` and leaves `basalt:scheme` unwritten; the
 * default still stores the raw value, and a changed prop follows on the attribute.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { BasaltProvider, SCHEME_KEY } from './provider'

const root = (): HTMLElement => document.documentElement

beforeEach(() => {
  localStorage.clear()
  root().removeAttribute('data-theme')
})
afterEach(cleanup)

describe('BasaltProvider persist', () => {
  test('persist={false} applies data-theme and writes no basalt:scheme key', () => {
    const view = render(
      <BasaltProvider scheme="dark" persist={false}>
        x
      </BasaltProvider>,
    )
    expect(root().getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(SCHEME_KEY)).toBeNull()
    view.rerender(
      <BasaltProvider scheme="light" persist={false}>
        x
      </BasaltProvider>,
    )
    expect(root().getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem(SCHEME_KEY)).toBeNull()
  })

  test('the default stores the raw scheme', () => {
    render(<BasaltProvider scheme="dark">x</BasaltProvider>)
    expect(localStorage.getItem(SCHEME_KEY)).toBe('dark')
  })
})
