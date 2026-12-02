/**
 * The parts a site's authored content shares: the MDX `pre` keeps the class `prose.css` colors Shiki
 * under (Astro's MDX drops it from a component's `pre`), a code block keeps its copy button clear of
 * the code, and a post list links its tags when told where.
 */
import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ComponentType, ReactElement } from 'react'
import { SiteCodeBlock } from './code-block'
import { siteMdxComponents } from './mdx'
import { SitePostList } from './post-list'
import { CODE_FRAME, COPY_BUTTON } from './markup'

const mdx = siteMdxComponents({ copyLabel: 'Copy', copiedLabel: 'Copied' })
const Pre = mdx['pre'] as unknown as ComponentType<Record<string, unknown>>
const render = (node: ReactElement): string => renderToStaticMarkup(node)

describe('siteMdxComponents pre', () => {
  test('a fence Shiki colored keeps astro-code, so its tokens take their colors', () => {
    const html = render(<Pre style={{ '--shiki-light': '#0e1116' }} data-language="sh" />)
    expect(html).toContain('data-language="sh" class="astro-code"')
    expect(html).toContain('data-basalt-code')
  })

  test('a plain fence gets no highlight class and a class of its own survives', () => {
    expect(render(<Pre />)).not.toContain('astro-code')
    expect(render(<Pre className="mine" />)).toContain('<pre class="mine"')
  })
})

describe('SiteCodeBlock', () => {
  const html = render(
    <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied" caption="a.ts">
      <pre>
        <code>x</code>
      </pre>
    </SiteCodeBlock>,
  )

  test('the pre ends before the copy button starts, so a scrolled line never runs under it', () => {
    expect(CODE_FRAME).toContain('[&_pre]:me-12')
    expect(CODE_FRAME).toContain('[&_pre]:overflow-x-auto')
    expect(COPY_BUTTON).toContain('absolute end-2 top-2')
    expect(COPY_BUTTON).not.toContain('bottom-')
  })

  test('the frame, not the pre, carries the surface, and the caption keeps clear of the button', () => {
    expect(CODE_FRAME).toContain('bg-inset')
    expect(CODE_FRAME).toContain('[&_pre]:bg-transparent')
    expect(html).toContain('<figcaption class="px-4 pt-2 pe-12')
  })
})

describe('SitePostList tagHref', () => {
  const posts = [{ href: '/a', title: 'A', tags: ['a b', 'c'] }]

  test('without it a tag is a chip, not a link', () => {
    const html = render(<SitePostList label="Posts" posts={posts} />)
    expect(html).toContain('<span class=')
    expect(html).not.toContain('href="/tags')
  })

  test('with it each tag links to its page, URL-encoded', () => {
    const html = render(<SitePostList label="Posts" posts={posts} tagHref="/tags/{tag}" />)
    expect(html).toContain('href="/tags/a%20b"')
    expect(html).toContain('href="/tags/c"')
  })
})
