/**
 * The tags `SiteHead.astro` writes, computed apart from Astro so a test can read them: the title,
 * the canonical URL, Open Graph, the Twitter card, the icons and browser chrome color, and the JSON-LD
 * of an article, a breadcrumb trail and the site.
 */
import { deriveV3 } from '../tokens/derive'

/** One author of an article: a name, or a name with the page that speaks for them. */
export type SiteHeadAuthor =
  | string
  | {
      name: string
      url?: string
      /** The author's schema.org type in the article's JSON-LD. Default `'Person'`. */
      type?: 'Person' | 'Organization'
    }

/** The social picture. `width` and `height` in pixels; `type` is read from the file's extension when left out. */
type SiteHeadImage = { src: string; alt?: string; width?: number; height?: number; type?: string }

/** One step of the trail to this page. The shape of a `SiteLink`; the last step may leave out `href`. */
type SiteHeadBreadcrumb = { label: string; href?: string }

/** The site itself: a `WebSite` object, and who or what stands behind it. */
type SiteHeadSite = {
  name: string
  /** The site's root. Default: `site` in `astro.config`. */
  url?: string | URL
  description?: string
  /** Pages that are the same thing elsewhere (a repository, a package registry). */
  sameAs?: readonly string[]
} & (
  | {
      type?: 'Organization'
      /** Absolute, or a path resolved against `site`. */
      logo?: string
    }
  | { type: 'SoftwareApplication'; applicationCategory?: string; operatingSystem?: string }
)

export type SiteHeadProps = {
  /** The page title: the `<title>`, `og:title` and the article headline. Your words, suffix included. */
  title: string
  /** One or two sentences: the meta description, `og:description` and the article's `description`. */
  description: string
  /** An article's headline in its JSON-LD, when it differs from the title (a title carries the site's suffix). Default `title`. */
  headline?: string
  /** The page's canonical URL: absolute, or a path resolved against `site`. Default: this page on `site`; none without a `site`. */
  canonical?: string | URL
  /** The social picture: absolute, or a path resolved against `site`. An imported image works as it is. */
  image?: string | SiteHeadImage
  /** `'article'` adds the article tags and the JSON-LD block; `'profile'`, a page about a person, writes the same tags as `'website'` under its own `og:type`. Default `'website'`. */
  type?: 'website' | 'article' | 'profile'
  /** `false` writes the viewport without `viewport-fit=cover`, for a site that pads no safe area: its page then stays clear of the notch in landscape. Default `true`. */
  viewportFit?: boolean
  /** An article's own `Article` JSON-LD block. `false` keeps the article tags and `og:type` but writes no block, for a page whose site writes a richer one. Default `true`. */
  articleJsonLd?: boolean
  /** The site's name (`og:site_name`). */
  siteName?: string
  /** The page's locale in Open Graph form (`en_US`). */
  locale?: string
  /**
   * The page in other languages, by `hreflang` value (`en`, `de`, `zh-Hans`, `x-default`): one
   * `<link rel="alternate">` each. An href is absolute or a path resolved against `site`; list this
   * page's own language too, as search engines expect.
   */
  alternates?: Readonly<Record<string, string | URL>>
  /** The date an article first appeared (a `Date` or an ISO string). */
  published?: Date | string
  /** The date an article last changed meaningfully. */
  modified?: Date | string
  /** Who wrote the article. */
  authors?: readonly SiteHeadAuthor[]
  /** The article's tags or topics. */
  tags?: readonly string[]
  /** Keep the page out of search results. */
  noindex?: boolean
  /** The Twitter card. Default `'summary_large_image'` with an `image`, else `'summary'`. */
  card?: 'summary' | 'summary_large_image'
  /** The site's Twitter handle (`@name`). */
  twitterSite?: string
  /** The icon files, as paths the browser loads them from. */
  icons?: { svg?: string; ico?: string; appleTouch?: string; manifest?: string }
  /** The browser chrome color per system scheme. Default: basalt's canvas; `false` writes none. */
  themeColor?: false | { light: string; dark: string }
  /** Tells the Dark Reader extension to leave the page alone, which has its own dark scheme. Default `true`. */
  darkReaderLock?: boolean
  /** The trail to this page, from the root to the page itself: a JSON-LD `BreadcrumbList`. */
  breadcrumbs?: readonly SiteHeadBreadcrumb[]
  /** Adds the JSON-LD `WebSite` and `Organization` or `SoftwareApplication`. Pass it on the home page. */
  site?: SiteHeadSite
}

/**
 * Where the page lives: Astro's `Astro.site` and `Astro.url.pathname`. `shareBase` is the site's base
 * path when `basaltAstro({ shareImages })` draws each page's picture.
 */
export type SiteHeadPage = {
  site?: URL | undefined
  pathname: string
  shareBase?: string | undefined
}

/** The size of a drawn share image. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const

/** The share image of a page, under the site's base: `/docs/colors/` is `/og/docs/colors.png`. */
export function shareImagePath(pathname: string, base = '/'): string {
  const rest = `${pathname}/`.startsWith(base) ? pathname.slice(base.length) : pathname
  const name = rest
    .split('/')
    .filter((segment) => segment !== '')
    .join('/')
    .replace(/\.html$/, '')
    .replace(/(^|\/)index$/, '')
  return `${base}og/${name === '' ? 'index' : name}.png`
}

/** One `<meta>` the head writes: `name` or `property`, and its content (none for a flag). */
export type SiteHeadMeta = { name?: string; property?: string; media?: string; content?: string }

export type SiteHeadTags = {
  title: string
  /** The viewport meta's content. */
  viewport: string
  canonical: string | null
  /** The `hreflang` links; a path without a `site` writes none. */
  alternates: { hreflang: string; href: string }[]
  /** The icon and manifest links. */
  links: { rel: string; href: string; type?: string; sizes?: string }[]
  meta: SiteHeadMeta[]
  /** The schema.org objects, one script each. */
  jsonLd: Record<string, unknown>[]
  /** What an indexed page leaves out that search results and share cards read, or `null`. */
  warning: string | null
}

function resolveUrl(value: string | URL, site: URL | undefined): string | null {
  if (value instanceof URL) return value.href
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value
  return site === undefined ? null : new URL(value, site).href
}

const iso = (value: Date | string): string => (value instanceof Date ? value.toISOString() : value)

const authorName = (a: SiteHeadAuthor): string => (typeof a === 'string' ? a : a.name)

const IMAGE_TYPES: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
}

const imageType = (url: string): string | undefined =>
  IMAGE_TYPES[/\.([a-z]+)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase() ?? '']

/** `de` or `pt-BR` as Open Graph writes a locale (`de_DE`, `pt_BR`); `null` for `x-default`. */
function ogLocale(hreflang: string): string | null {
  if (!/^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|\d{3}))?$/i.test(hreflang)) return null
  const { language, region } = new Intl.Locale(hreflang).maximize()
  return region === undefined ? null : `${language}_${region}`
}

/** The canvas of the default palette, derived once. */
let canvas: { light: string; dark: string } | undefined

function themeColorMeta(themeColor: SiteHeadProps['themeColor']): SiteHeadMeta[] {
  if (themeColor === false) return []
  const pair = themeColor ?? (canvas ??= deriveV3().colors.canvas)
  return (['light', 'dark'] as const).map((scheme) => ({
    name: 'theme-color',
    media: `(prefers-color-scheme: ${scheme})`,
    content: pair[scheme],
  }))
}

function iconLinks(icons: SiteHeadProps['icons']): SiteHeadTags['links'] {
  const links: SiteHeadTags['links'] = []
  if (icons?.ico !== undefined) links.push({ rel: 'icon', href: icons.ico, sizes: '32x32' })
  if (icons?.svg !== undefined) links.push({ rel: 'icon', href: icons.svg, type: 'image/svg+xml' })
  if (icons?.appleTouch !== undefined)
    links.push({ rel: 'apple-touch-icon', href: icons.appleTouch })
  if (icons?.manifest !== undefined) links.push({ rel: 'manifest', href: icons.manifest })
  return links
}

/** The tags a page's head carries, from its props and where it lives. */
export function siteHeadTags(props: SiteHeadProps, page: SiteHeadPage): SiteHeadTags {
  const type = props.type ?? 'website'
  const canonical = resolveUrl(props.canonical ?? page.pathname, page.site)
  const given =
    props.image ??
    (page.shareBase === undefined
      ? undefined
      : {
          src: shareImagePath(page.pathname, page.shareBase),
          alt: props.title,
          ...SHARE_IMAGE_SIZE,
        })
  const image =
    given === undefined
      ? null
      : resolveUrl(typeof given === 'string' ? given : given.src, page.site)
  const picture = typeof given === 'object' ? given : undefined
  const alternates = Object.entries(props.alternates ?? {}).flatMap(([hreflang, value]) => {
    const href = resolveUrl(value, page.site)
    return href === null ? [] : [{ hreflang, href }]
  })
  const meta: SiteHeadMeta[] = [
    { name: 'description', content: props.description },
    { property: 'og:type', content: type },
    { property: 'og:title', content: props.title },
    { property: 'og:description', content: props.description },
    { name: 'twitter:title', content: props.title },
    { name: 'twitter:description', content: props.description },
    {
      name: 'twitter:card',
      content: props.card ?? (image === null ? 'summary' : 'summary_large_image'),
    },
  ]
  if (props.noindex === true) meta.push({ name: 'robots', content: 'noindex' })
  if (canonical !== null) meta.push({ property: 'og:url', content: canonical })
  if (props.siteName !== undefined) meta.push({ property: 'og:site_name', content: props.siteName })
  if (props.locale !== undefined) meta.push({ property: 'og:locale', content: props.locale })
  const otherLocales = new Set(
    alternates.flatMap(({ hreflang, href }) => {
      const locale = href === canonical ? null : ogLocale(hreflang)
      return locale === null || locale === props.locale ? [] : [locale]
    }),
  )
  for (const content of otherLocales) meta.push({ property: 'og:locale:alternate', content })
  if (props.twitterSite !== undefined)
    meta.push({ name: 'twitter:site', content: props.twitterSite })
  if (image !== null) {
    meta.push({ property: 'og:image', content: image }, { name: 'twitter:image', content: image })
    if (picture?.width !== undefined)
      meta.push({ property: 'og:image:width', content: String(picture.width) })
    if (picture?.height !== undefined)
      meta.push({ property: 'og:image:height', content: String(picture.height) })
    const mime = picture?.type ?? imageType(image)
    if (mime !== undefined) meta.push({ property: 'og:image:type', content: mime })
    if (picture?.alt !== undefined)
      meta.push(
        { property: 'og:image:alt', content: picture.alt },
        { name: 'twitter:image:alt', content: picture.alt },
      )
  }
  if (type === 'article') {
    if (props.published !== undefined)
      meta.push({ property: 'article:published_time', content: iso(props.published) })
    if (props.modified !== undefined)
      meta.push({ property: 'article:modified_time', content: iso(props.modified) })
    for (const author of props.authors ?? [])
      meta.push({ property: 'article:author', content: authorName(author) })
    for (const tag of props.tags ?? []) meta.push({ property: 'article:tag', content: tag })
  }
  if (props.darkReaderLock !== false) meta.push({ name: 'darkreader-lock' })
  meta.push(...themeColorMeta(props.themeColor))
  const jsonLd =
    type === 'article' && props.articleJsonLd !== false
      ? [articleJsonLd(props, canonical, image)]
      : []
  if (props.breadcrumbs !== undefined && props.breadcrumbs.length > 0)
    jsonLd.push(breadcrumbJsonLd(props.breadcrumbs, page.site))
  if (props.site !== undefined) jsonLd.push(...siteJsonLd(props.site, page.site))
  return {
    title: props.title,
    viewport:
      props.viewportFit === false
        ? 'width=device-width, initial-scale=1'
        : 'width=device-width, initial-scale=1, viewport-fit=cover',
    canonical,
    alternates,
    links: iconLinks(props.icons),
    meta,
    jsonLd,
    warning: headWarning(props, image),
  }
}

function headWarning(props: SiteHeadProps, image: string | null): string | null {
  if (props.noindex === true) return null
  const gaps: string[] = []
  if (image === null) gaps.push('no `image`')
  if (props.type === 'article' && props.articleJsonLd !== false) {
    if (!(props.authors ?? []).some((a) => typeof a === 'object' && a.url !== undefined))
      gaps.push('no author `url`')
    if (props.modified === undefined) gaps.push('no `modified` date')
  }
  return gaps.length === 0 ? null : gaps.join(', ')
}

function breadcrumbJsonLd(
  steps: readonly SiteHeadBreadcrumb[],
  site: URL | undefined,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((step, i) => {
      const item = step.href === undefined ? null : resolveUrl(step.href, site)
      return {
        '@type': 'ListItem',
        position: i + 1,
        name: step.label,
        ...(item !== null && { item }),
      }
    }),
  }
}

function siteJsonLd(about: SiteHeadSite, site: URL | undefined): Record<string, unknown>[] {
  const url = resolveUrl(about.url ?? '/', site)
  const common = {
    '@context': 'https://schema.org',
    name: about.name,
    ...(url !== null && { url }),
  }
  const logo =
    about.type === 'SoftwareApplication' || about.logo === undefined
      ? null
      : resolveUrl(about.logo, site)
  return [
    { ...common, '@type': 'WebSite' },
    {
      ...common,
      '@type': about.type ?? 'Organization',
      ...(about.description !== undefined && { description: about.description }),
      ...(about.sameAs !== undefined && { sameAs: about.sameAs }),
      ...(logo !== null && { logo }),
      ...(about.type === 'SoftwareApplication' && {
        ...(about.applicationCategory !== undefined && {
          applicationCategory: about.applicationCategory,
        }),
        ...(about.operatingSystem !== undefined && { operatingSystem: about.operatingSystem }),
      }),
    },
  ]
}

function articleJsonLd(
  props: SiteHeadProps,
  canonical: string | null,
  image: string | null,
): Record<string, unknown> {
  const authors = (props.authors ?? []).map((a) => ({
    '@type': typeof a === 'object' ? (a.type ?? 'Person') : 'Person',
    name: authorName(a),
    ...(typeof a === 'object' && a.url !== undefined && { url: a.url }),
  }))
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: props.headline ?? props.title,
    description: props.description,
    ...(props.published !== undefined && { datePublished: iso(props.published) }),
    ...(props.modified !== undefined && { dateModified: iso(props.modified) }),
    ...(authors.length > 0 && { author: authors }),
    ...(image !== null && { image }),
    ...(props.tags !== undefined && props.tags.length > 0 && { keywords: props.tags.join(', ') }),
    ...(canonical !== null && { mainEntityOfPage: { '@type': 'WebPage', '@id': canonical } }),
  }
}

/** A JSON-LD object as the text of a `<script type="application/ld+json">`: `<` escaped so the text cannot close the tag. */
export function jsonLdText(value: Record<string, unknown>): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}
