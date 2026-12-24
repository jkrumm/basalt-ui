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

describe('BasaltProvider and the browser bar', () => {
  const pair =
    '<meta name="theme-color" media="(prefers-color-scheme: light)" content="white">' +
    '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="black">'
  const bar = (): (string | null)[] =>
    [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) =>
      meta.getAttribute('content'),
    )

  afterEach(() => {
    document.head.innerHTML = ''
  })

  test('a picked scheme colors the bar, auto gives the media pair again', () => {
    document.head.innerHTML = pair
    const view = render(<BasaltProvider scheme="dark">x</BasaltProvider>)
    expect(bar()).toEqual(['black', 'black'])
    view.rerender(<BasaltProvider scheme="auto">x</BasaltProvider>)
    expect(bar()).toEqual(['white', 'black'])
  })

  test('with no scheme prop, the pick the boot script stamped on reload colors the bar', () => {
    document.head.innerHTML = pair
    root().setAttribute('data-theme', 'dark')
    render(<BasaltProvider>x</BasaltProvider>)
    expect(bar()).toEqual(['black', 'black'])
  })

  test('themeColor false: no meta, nothing written', () => {
    render(<BasaltProvider scheme="dark">x</BasaltProvider>)
    expect(document.head.innerHTML).toBe('')
  })
})
