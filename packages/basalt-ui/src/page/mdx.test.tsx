/**
 * `mdxComponents`: the fixed map and its url policy. The full compiled-page proof
 * (every key through a real MDX compile, axe) is the playground's `scenarios/mdx.test.ts`.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import type { ComponentType, ReactElement } from 'react'
import { mdxComponents } from './mdx'

afterEach(cleanup)

const C = (name: string) => mdxComponents[name] as unknown as (p: object) => ReactElement

describe('headings', () => {
  test('slug the text and link to it', () => {
    const { container } = render(<>{C('h2')({ children: 'Reading dashboards' })}</>)
    const h = container.querySelector('h2')!
    expect(h.id).toBe('reading-dashboards')
    expect(h.querySelector('a')?.getAttribute('href')).toBe('#reading-dashboards')
  })

  test('keep an id the compiler already set', () => {
    const { container } = render(<>{C('h3')({ id: 'custom', children: 'Other' })}</>)
    expect(container.querySelector('h3')?.id).toBe('custom')
  })
})

describe('a', () => {
  test.each(['//h', '/\\h', 'javascript:alert(1)', 'http://h'])('%s emits no href', (href) => {
    const { container } = render(<>{C('a')({ href, children: 'x' })}</>)
    expect(container.querySelector('a')?.hasAttribute('href')).toBe(false)
  })

  test.each(['/a', '#f', 'https://h/p', 'mailto:a@b'])('%s keeps its href', (href) => {
    const { container } = render(<>{C('a')({ href, children: 'x' })}</>)
    expect(container.querySelector('a')?.getAttribute('href')).toBe(href)
  })
})

describe('table', () => {
  test('carries the hook SiteArticle and prose.css read', () => {
    const { container } = render(<>{C('table')({})}</>)
    expect(container.querySelector('table')?.parentElement?.dataset['slot']).toBe('markdown-table')
  })
})

describe('Tabs', () => {
  test('opens the first tab when no defaultValue is given', () => {
    const Tab = mdxComponents['Tab']!
    const tab = (value: string, label: string, text: string) =>
      createElement(
        Tab as ComponentType<object>,
        { key: value, value, label, children: text } as object,
      )
    const { container } = render(
      <>{C('Tabs')({ children: [tab('a', 'A', 'one'), tab('b', 'B', 'two')] })}</>,
    )
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toBe('one')
  })
})
