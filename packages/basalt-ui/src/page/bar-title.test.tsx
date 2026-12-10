import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { BarTitle } from './bar-title'
import { PageBar } from './page-bar'

afterEach(cleanup)

describe('BarTitle', () => {
  test('is the page h1, outside Page and the shell', () => {
    render(<BarTitle title="Sprint 42 planning" />)
    const heading = screen.getByRole('heading', { level: 1, name: 'Sprint 42 planning' })
    expect(heading.getAttribute('data-slot')).toBe('bar-title')
  })

  test('wraps: no truncation class, long words break', () => {
    render(<BarTitle title="A very long title" />)
    const { className } = screen.getByRole('heading', { level: 1 })
    expect(className).not.toContain('truncate')
    expect(className).toContain('[overflow-wrap:anywhere]')
  })

  test('takes a layout class and renders on the server', () => {
    const html = renderToString(<BarTitle title="Room" className="flex-1" />)
    expect(html).toContain('data-slot="bar-title"')
    expect(html).toContain('flex-1')
  })

  test('spaces words like a Section title', () => {
    render(<BarTitle title="Sign in" />)
    const { className } = screen.getByRole('heading', { level: 1 })
    expect(className).toContain('word-head')
  })

  test('PageBar outside a shell draws the same title style', () => {
    render(<PageBar title="Runs" />)
    const heading = screen.getByRole('heading', { level: 1, name: 'Runs' })
    expect(heading.className).toContain('[overflow-wrap:anywhere]')
  })
})
