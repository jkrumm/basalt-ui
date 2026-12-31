import { describe, expect, it } from 'bun:test'
import type { ShikiConfig } from 'astro'
import { basaltShiki } from './shiki'
import { jsonLdText, siteHeadTags } from './head'

const site = new URL('https://example.com')
const page = { site, pathname: '/guides/setup' }
const base = { title: 'Setup', description: 'Install it.' }
const metaOf = (tags: ReturnType<typeof siteHeadTags>, key: string): string | undefined =>
  tags.meta.find((m) => (m.name ?? m.property) === key)?.content

describe('siteHeadTags', () => {
  it('resolves the canonical against the site and mirrors it into og:url', () => {
    const tags = siteHeadTags(base, page)
    expect(tags.canonical).toBe('https://example.com/guides/setup')
    expect(metaOf(tags, 'og:url')).toBe('https://example.com/guides/setup')
    expect(metaOf(tags, 'og:type')).toBe('website')
    expect(tags.jsonLd).toEqual([])
  })

  it('writes no canonical and no og:url without a site, and keeps an absolute one', () => {
    const none = siteHeadTags(base, { pathname: '/x' })
    expect(none.canonical).toBeNull()
    expect(metaOf(none, 'og:url')).toBeUndefined()
    expect(siteHeadTags({ ...base, canonical: 'https://other.dev/a' }, page).canonical).toBe(
      'https://other.dev/a',
    )
  })

  it('writes one hreflang link per alternate, resolved against the site', () => {
    const alternates = { en: '/guides/setup', de: new URL('https://example.com/de/setup') }
    expect(siteHeadTags({ ...base, alternates }, page).alternates).toEqual([
      { hreflang: 'en', href: 'https://example.com/guides/setup' },
      { hreflang: 'de', href: 'https://example.com/de/setup' },
    ])
    expect(siteHeadTags(base, page).alternates).toEqual([])
    expect(siteHeadTags({ ...base, alternates }, { pathname: '/x' }).alternates).toEqual([
      { hreflang: 'de', href: 'https://example.com/de/setup' },
    ])
  })

  it('picks the Twitter card from the image', () => {
    expect(metaOf(siteHeadTags(base, page), 'twitter:card')).toBe('summary')
    const withImage = siteHeadTags({ ...base, image: { src: '/og.png', alt: 'A page' } }, page)
    expect(metaOf(withImage, 'twitter:card')).toBe('summary_large_image')
    expect(metaOf(withImage, 'og:image')).toBe('https://example.com/og.png')
    expect(metaOf(withImage, 'og:image:alt')).toBe('A page')
  })

  it('adds the article tags and the JSON-LD for an article only', () => {
    const tags = siteHeadTags(
      {
        ...base,
        type: 'article',
        published: '2026-11-20',
        modified: new Date('2026-11-21T00:00:00Z'),
        authors: ['Ada', { name: 'Bo', url: 'https://example.com/bo' }],
        tags: ['astro', 'seo'],
      },
      page,
    )
    expect(metaOf(tags, 'article:published_time')).toBe('2026-11-20')
    expect(metaOf(tags, 'article:modified_time')).toBe('2026-11-21T00:00:00.000Z')
    expect(tags.meta.filter((m) => m.property === 'article:tag')).toHaveLength(2)
    expect(tags.jsonLd[0]).toMatchObject({
      '@type': 'Article',
      headline: 'Setup',
      datePublished: '2026-11-20',
      author: [{ name: 'Ada' }, { name: 'Bo', url: 'https://example.com/bo' }],
      keywords: 'astro, seo',
      mainEntityOfPage: { '@id': 'https://example.com/guides/setup' },
    })
  })

  it('writes each author as a Person unless it names an Organization', () => {
    const tags = siteHeadTags(
      {
        ...base,
        type: 'article',
        authors: [
          'Ada',
          { name: 'Bo' },
          { name: 'RollHook', url: 'https://rollhook.com', type: 'Organization' },
        ],
      },
      page,
    )
    expect(tags.jsonLd[0]?.['author']).toEqual([
      { '@type': 'Person', name: 'Ada' },
      { '@type': 'Person', name: 'Bo' },
      { '@type': 'Organization', name: 'RollHook', url: 'https://rollhook.com' },
    ])
  })

  it('keeps the article tags with no Article block when articleJsonLd is off', () => {
    const tags = siteHeadTags(
      { ...base, type: 'article', articleJsonLd: false, published: '2026-11-20', authors: ['Ada'] },
      page,
    )
    expect(metaOf(tags, 'og:type')).toBe('article')
    expect(metaOf(tags, 'article:published_time')).toBe('2026-11-20')
    expect(tags.jsonLd.map((o) => o['@type'])).not.toContain('Article')
    expect(tags.warning).toBe('no `image`')
  })

  it('takes the article headline apart from a title with a site suffix', () => {
    const tags = siteHeadTags(
      { ...base, title: 'Setup | Docs', headline: 'Setup', type: 'article' },
      page,
    )
    expect(tags.jsonLd[0]).toMatchObject({ headline: 'Setup' })
    expect(metaOf(tags, 'og:title')).toBe('Setup | Docs')
  })

  it('noindex writes the robots tag', () => {
    expect(metaOf(siteHeadTags({ ...base, noindex: true }, page), 'robots')).toBe('noindex')
  })
})

const metaNamed = (name: string, props: Partial<Parameters<typeof siteHeadTags>[0]> = {}) =>
  siteHeadTags({ ...base, ...props }, page).meta.filter((m) => m.name === name)

describe('siteHeadTags icons and browser chrome', () => {
  it('keeps viewport-fit=cover unless the site turns it off', () => {
    expect(siteHeadTags(base, page).viewport).toBe(
      'width=device-width, initial-scale=1, viewport-fit=cover',
    )
    expect(siteHeadTags({ ...base, viewportFit: false }, page).viewport).toBe(
      'width=device-width, initial-scale=1',
    )
  })

  it('writes the theme color pair from the default canvas, or the one passed, or none', () => {
    expect(metaNamed('theme-color')).toEqual([
      { name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#efeff3' },
      { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#27272a' },
    ])
    const own = metaNamed('theme-color', { themeColor: { light: 'white', dark: 'black' } })
    expect(own.map((m) => m.content)).toEqual(['white', 'black'])
    expect(metaNamed('theme-color', { themeColor: false })).toEqual([])
  })

  it('locks Dark Reader out unless the page says otherwise', () => {
    expect(metaNamed('darkreader-lock')).toEqual([{ name: 'darkreader-lock' }])
    expect(metaNamed('darkreader-lock', { darkReaderLock: false })).toEqual([])
  })

  it('writes one link per icon passed', () => {
    const icons = {
      svg: '/favicon.svg',
      ico: '/favicon.ico',
      appleTouch: '/apple-touch-icon.png',
      manifest: '/manifest.json',
    }
    expect(siteHeadTags({ ...base, icons }, page).links).toEqual([
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.json' },
    ])
    expect(siteHeadTags(base, page).links).toEqual([])
  })
})

describe('siteHeadTags sharing', () => {
  it('writes the image size and type it knows', () => {
    const sized = siteHeadTags(
      { ...base, image: { src: '/og.jpg', width: 1200, height: 630 } },
      page,
    )
    expect(metaOf(sized, 'og:image:width')).toBe('1200')
    expect(metaOf(sized, 'og:image:height')).toBe('630')
    expect(metaOf(sized, 'og:image:type')).toBe('image/jpeg')
    const unknown = siteHeadTags({ ...base, image: '/og?page=setup' }, page)
    expect(metaOf(unknown, 'og:image:width')).toBeUndefined()
    expect(metaOf(unknown, 'og:image:type')).toBeUndefined()
    const typed = siteHeadTags({ ...base, image: { src: '/og', type: 'image/png' } }, page)
    expect(metaOf(typed, 'og:image:type')).toBe('image/png')
  })

  it('names the other languages as og:locale:alternate, not its own nor x-default', () => {
    const alternates = {
      en: '/guides/setup',
      de: '/de/setup',
      'pt-BR': '/pt-br/setup',
      'x-default': '/guides/setup',
    }
    const others = siteHeadTags({ ...base, alternates, locale: 'en_US' }, page)
      .meta.filter((m) => m.property === 'og:locale:alternate')
      .map((m) => m.content)
    expect(others).toEqual(['de_DE', 'pt_BR'])
  })
})

describe('siteHeadTags structured data', () => {
  it('writes a BreadcrumbList with absolute items, the last without one', () => {
    const breadcrumbs = [{ label: 'Home', href: '/' }, { label: 'Setup' }]
    expect(siteHeadTags({ ...base, breadcrumbs }, page).jsonLd).toEqual([
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
          { '@type': 'ListItem', position: 2, name: 'Setup' },
        ],
      },
    ])
    expect(siteHeadTags({ ...base, breadcrumbs: [] }, page).jsonLd).toEqual([])
  })

  it('writes WebSite and Organization from a site', () => {
    const jsonLd = siteHeadTags({ ...base, site: { name: 'Ex', logo: '/logo.png' } }, page).jsonLd
    expect(jsonLd.map((o) => o['@type'])).toEqual(['WebSite', 'Organization'])
    expect(jsonLd[0]).toMatchObject({ name: 'Ex', url: 'https://example.com/' })
    expect(jsonLd[1]).toMatchObject({ logo: 'https://example.com/logo.png' })
  })

  it('writes SoftwareApplication in place of Organization', () => {
    const jsonLd = siteHeadTags(
      {
        ...base,
        site: {
          name: 'Ex',
          type: 'SoftwareApplication',
          applicationCategory: 'DeveloperApplication',
        },
      },
      page,
    ).jsonLd
    expect(jsonLd.map((o) => o['@type'])).toEqual(['WebSite', 'SoftwareApplication'])
    expect(jsonLd[1]).toMatchObject({ applicationCategory: 'DeveloperApplication' })
  })
})

describe('siteHeadTags profile', () => {
  it('writes og:type profile, with no article tags or Article block', () => {
    const tags = siteHeadTags(
      { ...base, type: 'profile', published: '2026-12-01', authors: ['Ada'], tags: ['a'] },
      page,
    )
    expect(metaOf(tags, 'og:type')).toBe('profile')
    expect(tags.meta.filter((m) => m.property?.startsWith('article:'))).toEqual([])
    expect(tags.jsonLd).toEqual([])
  })
})

describe('siteHeadTags warning', () => {
  it('names every gap of a page once, and none for a complete or unindexed one', () => {
    expect(siteHeadTags(base, page).warning).toBe('no `image`')
    expect(siteHeadTags({ ...base, type: 'article', authors: ['Ada'] }, page).warning).toBe(
      'no `image`, no author `url`, no `modified` date',
    )
    const complete = siteHeadTags(
      {
        ...base,
        type: 'article',
        image: '/og.png',
        authors: [{ name: 'Ada', url: 'https://example.com/ada' }],
        modified: '2026-12-01',
      },
      page,
    )
    expect(complete.warning).toBeNull()
    expect(siteHeadTags({ ...base, noindex: true }, page).warning).toBeNull()
  })
})

describe('jsonLdText', () => {
  it('cannot close its own script tag', () => {
    const text = jsonLdText({ headline: '</script><script>alert(1)</script>' })
    expect(text).not.toContain('<')
    expect(JSON.parse(text)).toEqual({ headline: '</script><script>alert(1)</script>' })
  })
})

describe('basaltShiki', () => {
  it('writes both themes as custom properties and no color of its own', () => {
    expect(basaltShiki.defaultColor).toBe(false)
    expect(Object.keys(basaltShiki.themes).toSorted()).toEqual(['dark', 'light'])
  })

  it('is assignable to Astro markdown.shikiConfig with no cast', () => {
    const shikiConfig: Partial<ShikiConfig> = basaltShiki
    expect(shikiConfig.themes?.['light']).toBe('github-light-high-contrast')
  })
})
