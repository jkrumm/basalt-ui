/** `SiteHero`'s one effect: `accent` or `video`, and nothing new in the markup without one. */
import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteHero } from './hero'

const media = <img src="/shot.png" alt="shot" />
const VIDEO = { src: '/loop.mp4', type: 'video/mp4', poster: '/poster.jpg' }

/** What a hero with no effect rendered before `accent` and `video` existed. */
const PLAIN =
  '<link rel="preload" as="image" href="/shot.png"/><section data-slot="site-hero" class="@container"><div class="mx-auto w-full max-w-[80rem] px-4 @regular:px-6 grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-12 @[64rem]:py-20 @[64rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @[64rem]:gap-16"><div class="flex min-w-0 flex-col gap-6"><h1 class="max-w-[22ch] font-head text-display font-semibold text-balance text-foreground @[64rem]:text-hero">t</h1></div><div class="min-w-0"><img src="/shot.png" alt="shot"/></div></div></section>'

const render = (node: React.ReactElement): string => renderToStaticMarkup(node)
const mediaWrapper = (html: string): string =>
  /<div class="([^"]*)"><img src="\/shot/.exec(html)![1]!

describe('SiteHero: one effect', () => {
  test('a hero with neither writes the markup it always wrote', () => {
    const html = render(<SiteHero title="t" media={media} />)
    expect(html).toBe(PLAIN)
  })

  test('accent="beam" rings the media wrapper and adds no mesh', () => {
    const html = render(<SiteHero title="t" media={media} accent="beam" />)
    expect(mediaWrapper(html).split(' ')).toContain('border-beam')
    expect(mediaWrapper(html).split(' ')).toContain('rounded-card')
    expect(html).not.toContain('mesh-field')
  })

  test('accent="mesh" puts a hidden mesh field behind the content', () => {
    const html = render(<SiteHero title="t" media={media} accent="mesh" />)
    expect(html).toContain('<div aria-hidden="true" class="mesh-field ')
    expect(html).not.toContain('border-beam')
  })

  test('video writes the poster and a muted looping video', () => {
    const html = render(<SiteHero title="t" video={VIDEO} />)
    expect(html).toMatch(/<img src="\/poster\.jpg" alt="" loading="eager" fetchPriority="high"/i)
    const video = /<video [^>]*>/.exec(html)![0].toLowerCase()
    for (const attribute of ['autoplay', 'muted', 'loop', 'playsinline']) {
      expect(video).toContain(`${attribute}=""`)
    }
    expect(video).toContain('preload="none"')
    expect(video).toContain('tabindex="-1"')
    expect(html).toContain(
      '<source src="/loop.mp4" type="video/mp4" media="(prefers-reduced-motion: no-preference)"/>',
    )
    expect(html).not.toContain('<script')
  })

  test('the type takes one effect only', () => {
    // @ts-expect-error accent and video exclude each other
    const both = <SiteHero title="t" accent="beam" video={VIDEO} />
    expect(both).toBeDefined()
  })
})
