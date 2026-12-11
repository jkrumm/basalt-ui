import type { ReactElement } from 'react'
import { cn } from '../core/cn'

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
  /** On the image, which fills the box's width: a crop (`aspect-4/5 object-cover object-top`). */
  imageClassName?: string
}

const NARROW = '(max-width: 40rem)'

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
  const image = (shot: SiteShot) => (
    <img
      src={shot.src}
      width={shot.width}
      height={shot.height}
      alt={alt}
      // a hidden lazy image is never fetched, which is what keeps the other scheme's file off the wire
      loading="lazy"
      decoding="async"
      className={cn('h-auto w-full', imageClassName)}
    />
  )
  return (
    <div data-slot="site-picture" className={className}>
      {/* oxlint-disable-next-line basalt/dark-fork -- a picture is a file per scheme: an <img> takes no token */}
      <picture className="block dark:hidden">
        {sources(light, narrow?.light)}
        {image(light)}
      </picture>
      {/* oxlint-disable-next-line basalt/dark-fork -- the dark file of the same picture */}
      <picture className="hidden dark:block">
        {sources(dark, narrow?.dark)}
        {image(dark)}
      </picture>
    </div>
  )
}
