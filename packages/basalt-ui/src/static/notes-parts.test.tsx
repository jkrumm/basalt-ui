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

describe('SitePostList layout="cards"', () => {
  const posts = Array.from({ length: 6 }, (_, i) => ({
    href: `/blog/planning-poker-guide-${i}`,
    title: `How to run an estimation round, part ${i}`,
    description:
      'What the team does before the vote, during it and after the cards are on the table.',
    date: `2026-11-1${i}`,
    meta: '6 min read',
    image: {
      light: `/social/planning-poker-guide-${i}.png`,
      dark: `/social/planning-poker-guide-${i}-dark.png`,
      width: 1200,
      height: 630,
    },
  }))
  const host = document.createElement('div')
  const html = render(<SitePostList layout="cards" label="Blog" posts={posts} />)
  host.innerHTML = html

  test('each tile is one link named by its title', () => {
    const links = [...host.querySelectorAll('a')]
    expect(links.map((a) => a.textContent)).toEqual(posts.map((p) => p.title))
    expect([...host.querySelectorAll('img')].every((img) => img.getAttribute('alt') === '')).toBe(
      true,
    )
  })

  test('only the first row of light pictures loads at once', () => {
    const lazy = (cls: string): (string | null)[] =>
      [...host.querySelectorAll(`img.${cls}`)].map((img) => img.getAttribute('loading'))
    expect(lazy('dark\\:hidden')).toEqual([null, null, null, 'lazy', 'lazy', 'lazy'])
    expect(lazy('dark\\:block')).toEqual(Array.from({ length: 6 }, () => 'lazy'))
  })

  test('a six card index stays under 1.5 kB gzip', () => {
    expect(Bun.gzipSync(html).length).toBeLessThan(1536)
  })

  test('a post with no picture is a text tile, and the list layout draws none', () => {
    const bare = [{ href: '/a', title: 'A' }]
    expect(render(<SitePostList layout="cards" label="Blog" posts={bare} />)).not.toContain('<img')
    expect(render(<SitePostList label="Blog" posts={posts} />)).not.toContain('<img')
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
