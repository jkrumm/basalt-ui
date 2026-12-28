import { useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const photoParts = ['photo'] as const

type ImageState = { src: string; state: 'loaded' | 'failed' }

export type PhotoProps = Omit<
  ComponentProps<'span'>,
  'className' | 'children' | 'color' | 'style' | 'role'
> & {
  /** The box: `aspect-*`, `w-*`, `h-*`. The picture and its fallback fill it, so a late or failed image changes nothing around it. */
  className?: string
  /** The image URL. Undefined or empty draws the fallback at once; a new value tries again. */
  src: string | undefined
  /** What the picture shows. Empty for a decorative picture (its fallback is silent), else its name. */
  alt: string
  srcSet?: string
  sizes?: string
  /** Default `lazy`: the browser fetches the image when it nears the viewport. */
  loading?: 'lazy' | 'eager'
  /**
   * `cover` (default) fills the box of `className` and crops. `natural` needs no box: the picture keeps its
   * own width and height, shrinks to the width of its container and is never cropped.
   */
  fit?: 'cover' | 'natural'
  /**
   * What stands in when there is no picture, or `none` to draw nothing. Left out, `cover` draws a quiet
   * box; `natural` has no box to fill and draws `alt` as muted text. A node in `natural` is in flow,
   * so give it phrasing content where the picture sits in a paragraph.
   */
  fallback?: ReactNode | 'none'
  /** The picture did not load, also when it failed before the page hydrated. A new `src` tries again. */
  onFail?: () => void
}

/**
 * A picture that never shows the browser's broken-image glyph. While it loads, its box is a quiet fill
 * of the same size; when it is missing or fails, the box shows `fallback`, which is that quiet fill by
 * default. A picture that fails before the page hydrates is caught too, and `fallback="none"` leaves the
 * picture out entirely. A picture of unknown size, in running text, takes `fit="natural"`: it keeps its
 * own size up to the width of its container, and its fallback sits in the
 * line: without a `fallback` node that is the `alt` text.
 *
 * @useWhen a picture comes from a URL that may be missing or fail: a cover, a poster, a course card, a journal entry
 * @neverWhen the picture is a person or a company face (use Avatar), or an icon (use the icon itself)
 * @instead Avatar
 * @example
 * <Photo src={item.cover} alt="" className="aspect-2/3 w-full" />
 * <Photo fit="natural" src={image.url} alt={image.alt} fallback={<a href={image.url}>{image.alt}</a>} />
 * <Photo src={user.photo} alt="Ada Lovelace's cover" fallback={<ImageOff aria-hidden className="size-icon" />} />
 */
export function Photo(props: PhotoProps): ReactElement | null {
  // A new src is a new box, so a loaded or failed state never outlives the src it was measured for.
  return <PhotoBox key={props.src || ''} {...props} />
}

function PhotoBox({
  src,
  alt,
  srcSet,
  sizes,
  loading = 'lazy',
  fit = 'cover',
  fallback,
  onFail,
  className,
  ...props
}: PhotoProps): ReactElement | null {
  const [seen, setSeen] = useState<ImageState | undefined>()
  const url = src || undefined
  const state = url !== undefined && seen?.src === url ? seen.state : undefined
  const showsImage = url !== undefined && state !== 'failed'
  if (!showsImage && fallback === 'none') return null
  const named = alt !== ''
  const node = fallback === undefined || fallback === 'none' ? undefined : fallback
  const fail = (failed: string): void => {
    setSeen({ src: failed, state: 'failed' })
    onFail?.()
  }
  const natural = fit === 'natural'
  const picture = showsImage && (
    <img
      key={url}
      src={url}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={loading}
      decoding="async"
      draggable={false}
      ref={(img) => {
        if (!img || state !== undefined || url === undefined || !img.complete) return
        if (img.naturalWidth > 0) setSeen({ src: url, state: 'loaded' })
        else fail(url)
      }}
      onLoad={() => url !== undefined && setSeen({ src: url, state: 'loaded' })}
      onError={() => url !== undefined && fail(url)}
      className={cn(
        'transition-opacity',
        natural ? 'block h-auto max-w-full' : 'absolute inset-0 size-full object-cover',
        state === 'loaded' ? 'opacity-100' : 'opacity-0',
      )}
    />
  )
  if (natural) {
    // No box: the picture or what stands in for it takes its own room in the line.
    return (
      <span
        {...props}
        data-slot="photo"
        data-image={state === 'loaded' ? '' : undefined}
        className={cn('inline-block max-w-full align-bottom', className)}
      >
        {showsImage ? (
          picture
        ) : (
          <span
            role={named && node !== undefined ? 'group' : undefined}
            aria-label={named && node !== undefined ? alt : undefined}
            aria-hidden={named ? undefined : 'true'}
            data-fallback=""
            className="text-muted-foreground"
          >
            {node ?? alt}
          </span>
        )}
      </span>
    )
  }
  return (
    <span
      {...props}
      data-slot="photo"
      data-image={state === 'loaded' ? '' : undefined}
      className={cn('relative block overflow-hidden', className)}
    >
      {picture}
      {state !== 'loaded' && (
        <span
          role={named && !showsImage ? 'img' : undefined}
          aria-label={named && !showsImage ? alt : undefined}
          aria-hidden={named && !showsImage ? undefined : 'true'}
          data-fallback=""
          className="absolute inset-0 flex items-center justify-center bg-muted"
        >
          {showsImage ? undefined : node}
        </span>
      )}
    </span>
  )
}
