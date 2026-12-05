import type { LightboxProps } from './lightbox'

/**
 * Hand-authored guard for `lightbox` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The guard pins the props a caller binds.
 */

// basalt:guard requires
type CalledPicture = { src: string; alt: string; caption?: string; thumb?: string }
type CalledLightbox = {
  items: readonly CalledPicture[]
  index: number
  onIndexChange: (index: number) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  thumbnails?: boolean
}

export const requiresLightbox = (
  c: CalledLightbox,
): Pick<
  LightboxProps,
  'items' | 'index' | 'onIndexChange' | 'open' | 'onOpenChange' | 'label' | 'thumbnails'
> => c

// basalt:guard closed
// @ts-expect-error a picture says what it shows: an image without `alt` has no name
export const unnamed: LightboxProps['items'][number] = { src: 'a.png' }
