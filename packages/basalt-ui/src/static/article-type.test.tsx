import { describe, expect, test } from 'bun:test'
import type { ComponentType, ReactElement } from 'react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { siteMdxComponents } from './mdx'

const mdx = siteMdxComponents({ copyLabel: 'Copy', copiedLabel: 'Copied' })

function markup(name: string, props: Record<string, unknown>): string {
  const Part = mdx[name] as unknown as ComponentType<Record<string, unknown>>
  return renderToStaticMarkup(createElement(Part, props) as ReactElement)
}

/** Stands in for Astro's slot element: rendered HTML carried on `value`. */
function Slot({ value }: { value: string }): ReactElement {
  return createElement('span', { dangerouslySetInnerHTML: { __html: value } })
}

describe('siteMdxComponents: the article type parts', () => {
  test('the map carries Lead and Pull', () => {
    expect(Object.keys(mdx)).toEqual(expect.arrayContaining(['Lead', 'Pull']))
  })

  test('Lead is one marked paragraph', () => {
    expect(markup('Lead', { children: 'The answer first.' })).toBe(
      '<p data-lead="">The answer first.</p>',
    )
  })

  test('Lead takes the paragraph MDX wraps around words on their own lines', () => {
    const children = createElement('p', null, 'The answer first.')
    expect(markup('Lead', { children })).toBe('<p data-lead="">The answer first.</p>')
  })

  test('Lead takes the paragraphs out of the HTML Astro hands it as a slot', () => {
    const slot = (value: string) => createElement(Slot, { value })
    expect(markup('Lead', { children: slot('<p>The answer first.</p>') })).toBe(
      '<p data-lead=""><span>The answer first.</span></p>',
    )
    expect(markup('Lead', { children: slot('<p>One.</p><p>Two.</p>') })).toBe(
      '<p data-lead=""><span>One. Two.</span></p>',
    )
  })

  test('Lead keeps two paragraphs apart', () => {
    const children = [
      createElement('p', { key: 'a' }, 'One.'),
      createElement('p', { key: 'b' }, 'Two.'),
    ]
    expect(markup('Lead', { children })).toBe('<p data-lead="">One. Two.</p>')
  })

  test('Pull is a wide quote with no footer unless someone said it', () => {
    expect(markup('Pull', { children: 'Nothing, until it opens.' })).toBe(
      '<blockquote data-pull="" data-wide="">Nothing, until it opens.</blockquote>',
    )
    expect(markup('Pull', { cite: 'Ada', children: 'Nothing, until it opens.' })).toBe(
      '<blockquote data-pull="" data-wide="">Nothing, until it opens.<footer>Ada</footer></blockquote>',
    )
  })

  test('Figure captions its content and leaves the measure when wide', () => {
    expect(markup('Figure', { caption: 'Bytes.', width: 'wide', children: 'chart' })).toBe(
      '<figure data-wide="">chart<figcaption>Bytes.</figcaption></figure>',
    )
    expect(markup('Figure', { children: 'chart' })).toBe('<figure>chart</figure>')
  })
})
