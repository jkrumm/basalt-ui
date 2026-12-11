import type { ReactElement } from 'react'
import { cn, vars } from '../core/cn'

/** One file of a picture: its URL and size, and optionally the same picture in better formats. */
export type SiteShot = {
  /** The file every browser reads (PNG or WebP). */
  src: string
  /** The file's width and height; their ratio holds the picture's box before it loads. */
  width: number
  height: number
  /** The same picture in other formats, the one to prefer first (AVIF). */
  formats?: readonly { type: string; src: string }[]
}

/** A picture's two files, one per color scheme. */
type SiteShotPair = {
  light: SiteShot
  dark: SiteShot
}

export type SitePictureProps = SiteShotPair & {
  /** What the picture shows, the same words for both schemes. */
  alt: string
  /** Other files for a viewport up to 40rem wide: a phone shot of the same view. */
  narrow?: SiteShotPair
  /** On the box around the picture: a width, margins, a grid area. */
  className?: string
  /**
   * On the image, which fills the box's width: a crop (`aspect-4/5 object-cover object-top`). An
   * `aspect-auto` here (bare or behind `@narrow:`, `@regular:` or `@wide:`) means "the ratio of the file
   * shown": it keeps that file's width and height as the ratio before it decodes, where a plain
   * `aspect-ratio: auto` leaves the box with no height until then.
   */
  imageClassName?: string
}

const NARROW = '(max-width: 40rem)'

/**
 * `aspect-auto` with the file's own ratio behind it: a plain `aspect-ratio: auto` drops the ratio the
 * `width` and `height` give, so the image has no height until its file decodes. Written out in full
 * (not built from a prefix) so the stylesheet finds each class.
 */
const FILE_RATIO: Readonly<Record<string, string>> = {
  '': 'aspect-(--site-picture-ratio)',
  '@narrow:': '@narrow:aspect-(--site-picture-ratio)',
  '@regular:': '@regular:aspect-(--site-picture-ratio)',
  '@wide:': '@wide:aspect-(--site-picture-ratio)',
}
const ASPECT_AUTO = /^(@narrow:|@regular:|@wide:)?aspect-auto$/

/** The ratio of the file shown: the wide one, and the narrow one up to the width the narrow sources take. */
const RATIO_OF_SHOWN_FILE =
  '[--site-picture-ratio:auto_var(--site-picture-wide)] [@media(max-width:40rem)]:[--site-picture-ratio:auto_var(--site-picture-narrow)]'

const ratioOf = (shot: SiteShot) => `${shot.width} / ${shot.height}`

function withFileRatio(className: string | undefined): string | undefined {
  return className
    ?.split(/\s+/)
    .map((token) => {
      const tier = ASPECT_AUTO.exec(token)
      return tier ? FILE_RATIO[tier[1] ?? '']! : token
    })
    .join(' ')
}

/** The sources the browser tries in order: narrow before wide, a preferred format before `src`. */
function sources(wide: SiteShot, narrow: SiteShot | undefined): ReactElement[] {
  const files = (shot: SiteShot) => [...(shot.formats ?? []), { type: undefined, src: shot.src }]
  const tiers = [
    ...(narrow ? [{ shot: narrow, media: NARROW, list: files(narrow) }] : []),
    // the wide `src` itself is the `img`
    { shot: wide, media: undefined, list: wide.formats ?? [] },
  ]
  return tiers.flatMap(({ shot, media, list }) =>
    list.map(({ type, src }) => (
      <source
        key={`${media ?? ''}${type ?? ''}${src}`}
        media={media}
        type={type}
        srcSet={src}
        width={shot.width}
        height={shot.height}
      />
    )),
  )
}

/**
 * A picture with one file per color scheme, for a product shot that follows the page: the system's
 * scheme, or the reader's choice on `data-theme`. Two lazy images, of which CSS shows one, so the
 * page needs no script and fetches only the file it shows (with scripting off a browser ignores
 * `loading="lazy"` and fetches both). Switching the scheme loads the other file then. A picture that
 * reads the same in both schemes (a photo) is a plain `<img>`.
 *
 * @useWhen a content page shows a screenshot that exists in light and dark
 * @neverWhen the picture is a post's cover in a list (use `SitePostList layout="cards"`'s `image`)
 * @instead SitePostList
 *
 * @example
 * <SiteWindow>
 *   <SitePicture
 *     alt="The dashboard"
 *     light={{ src: '/dashboard-light.webp', width: 1440, height: 900 }}
 *     dark={{ src: '/dashboard-dark.webp', width: 1440, height: 900 }}
 *   />
 * </SiteWindow>
 */
export function SitePicture({
  light,
  dark,
  narrow,
  alt,
  className,
  imageClassName,
}: SitePictureProps): ReactElement {
  const image = (shot: SiteShot, phone: SiteShot | undefined) => (
    <img
      src={shot.src}
      width={shot.width}
      height={shot.height}
      alt={alt}
      // a hidden lazy image is never fetched, which is what keeps the other scheme's file off the wire
      loading="lazy"
      decoding="async"
      className={cn('h-auto w-full', RATIO_OF_SHOWN_FILE, withFileRatio(imageClassName))}
      style={vars({
        '--site-picture-wide': ratioOf(shot),
        '--site-picture-narrow': ratioOf(phone ?? shot),
      })}
    />
  )
  return (
    <div data-slot="site-picture" className={className}>
      {/* oxlint-disable-next-line basalt/dark-fork -- a picture is a file per scheme: an <img> takes no token */}
      <picture className="block dark:hidden">
        {sources(light, narrow?.light)}
        {image(light, narrow?.light)}
      </picture>
      {/* oxlint-disable-next-line basalt/dark-fork -- the dark file of the same picture */}
      <picture className="hidden dark:block">
        {sources(dark, narrow?.dark)}
        {image(dark, narrow?.dark)}
      </picture>
    </div>
  )
}
