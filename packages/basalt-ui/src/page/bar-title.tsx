import type { ReactElement } from 'react'
import { cn } from '../core/cn'

/** The title class: `PageBar` draws it outside a shell, `BarTitle` anywhere and `Heading` at its own size. Internal: not in the barrel. */
export const BAR_TITLE =
  'm-0 min-w-0 font-head text-lg font-semibold tracking-tight word-head text-balance text-foreground [overflow-wrap:anywhere]'

export type BarTitleProps = {
  /** The screen's name. It wraps onto further lines at a narrow width and never ends in an ellipsis. */
  title: string
  /** Layout only (`shrink`, `flex-1`). */
  className?: string
}

/**
 * The title of a screen that has its own top bar and no `Page`: the page's `h1`, in the bar's
 * title style. It wraps and never truncates, so a long or translated name stays readable at 360 px.
 *
 * @useWhen a game, kiosk or other single-screen app draws its own top bar and needs to name the screen with a heading
 * @neverWhen the screen is a `Page` (use `PageBar` `title`, which draws this heading) or the title belongs to a card (use the card title)
 * @instead PageBar, Section
 *
 * @example
 * <header className="flex items-center gap-3">
 *   <BarTitle title="Sprint 42 planning" className="shrink" />
 *   <RoomMenu />
 * </header>
 */
export function BarTitle({ title, className }: BarTitleProps): ReactElement {
  return (
    <h1 data-slot="bar-title" className={cn(BAR_TITLE, className)}>
      {title}
    </h1>
  )
}
