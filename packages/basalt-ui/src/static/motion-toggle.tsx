import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { Glyph } from './glyphs'

export type SiteMotionToggleProps = {
  /** The button's name and tooltip while the motion plays ("Pause motion"). */
  pause: string
  /** The name and tooltip while the motion is stopped ("Play motion"). */
  play: string
  /**
   * The selector of the element whose motion stops: the closest match around the button, else the
   * first on the page. The nearest `main` by default.
   */
  target?: string
  /** Places the button, in the corner of the moving picture. */
  className?: string
}

const TIP = 'whitespace-nowrap rounded-chip bg-card px-2 py-1 text-xs text-foreground shadow-raised'

/**
 * One quiet icon button that stops the motion of a page (WCAG 2.2.2) and starts it again.
 * `siteScript()` makes it work: it sets `data-motion="reduced"` on the target, which basalt's CSS
 * reads for every animation and transition under it, dispatches a bubbling `basalt:motion` event
 * there (`detail.paused`) for a canvas or an island, and remembers the choice for the visit
 * (`sessionStorage`). An island that mounts later reads the attribute. Hidden under
 * `prefers-reduced-motion`, where nothing moves, and with scripting off, where it would do nothing.
 *
 * Put it in the corner of the moving picture, never in the text column of a hero.
 *
 * @useWhen a content page has motion that runs longer than five seconds beside other content
 * @neverWhen nothing on the page loops or moves by itself: show the picture alone
 * @instead SitePicture
 *
 * @example
 * <SiteMotionToggle pause="Pause motion" play="Play motion" className="absolute end-3 bottom-3" />
 */
export function SiteMotionToggle({
  pause,
  play,
  target,
  className,
}: SiteMotionToggleProps): ReactElement {
  return (
    <button
      type="button"
      data-slot="motion-toggle"
      data-basalt-motion=""
      data-target={target}
      className={cn(
        'group focus-ring relative inline-flex size-7 items-center justify-center rounded-ctrl bg-inset text-muted-foreground hover:text-foreground motion-reduce:hidden [@media(scripting:none)]:hidden',
        className,
      )}
    >
      <span className="inline-flex group-data-paused:hidden">
        <Glyph name="pause" />
      </span>
      <span className="hidden group-data-paused:inline-flex">
        <Glyph name="play" />
      </span>
      <span className="pointer-events-none absolute end-0 bottom-full mb-1 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
        <span className={cn(TIP, 'block group-data-paused:hidden')}>{pause}</span>
        <span className={cn(TIP, 'hidden group-data-paused:block')}>{play}</span>
      </span>
    </button>
  )
}
