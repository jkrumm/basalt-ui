import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { Slot } from './types'

export type SiteBandProps = {
  /** The blocks of one section. A landing block drops its own vertical padding here. */
  children: Slot
  /**
   * The pattern behind the content. `grid` and `dots` fade out on every side from the top edge and
   * are gone before the bottom one. `field` is a faint brand tint that rises to the band's bottom
   * edge and ends there, with no bottom padding: put the framed product last. `mesh`, for a page that
   * sells, is the kit's mesh lights, fainter, behind a closing moment, drifting where motion is
   * allowed and ending on the band's surface; on `brand` next to nothing shows.
   */
  backdrop?: 'none' | 'grid' | 'dots' | 'field' | 'mesh'
  /** The band's surface. `inverted` draws the other color scheme, `night` the dark one in both, `brand` the brand fill. */
  tone?: 'canvas' | 'raised' | 'inverted' | 'night' | 'brand'
  /** An anchor target for the section. */
  id?: string
  className?: string
}

/**
 * A full-width section with its own surface, pattern and padding (48px on a phone, 96 to 128px on a
 * wide screen). It sets no width and no gutter: the landing blocks inside carry them, your own
 * element takes `BLOCK_FRAME`. Static HTML and CSS only, styled by
 * `basalt-ui/static.css` (what `basaltAstro()` writes), not by an app's `tailwind.css`. Print drops the pattern and draws
 * `inverted`, `night` and `brand` light. `inverted` flips the tokens, not the page's scheme: a code block, a
 * `<picture>` source and a `dark:` class inside it still follow the page, and its neutrals and
 * chart ramps are the shipped ones even where the site retunes them. Keep a `brand` band to a title, a text and actions; `field`
 * draws nothing on it.
 *
 * A closing moment is `<SiteBand tone="brand">` around a `SiteCallToAction`, or `backdrop="mesh"` on
 * `canvas`.
 *
 * @useWhen a landing page needs one section to stand apart: a hero with depth, a bold closing moment
 * @neverWhen every section would take one (a page has a few bands), or the surface is one card
 * @instead SiteHero, SiteCallToAction
 *
 * @example
 * <SiteBand backdrop="field">
 *   <SiteHero title="Plan a sprint in one call" media={<img src="/room.png" alt="A room" />} />
 * </SiteBand>
 */
export function SiteBand({
  children,
  backdrop = 'none',
  tone = 'canvas',
  id,
  className,
}: SiteBandProps): ReactElement {
  return (
    <div
      data-slot="site-band"
      data-backdrop={backdrop}
      data-tone={tone}
      id={id}
      className={cn('site-band @container', className)}
    >
      {children}
    </div>
  )
}
