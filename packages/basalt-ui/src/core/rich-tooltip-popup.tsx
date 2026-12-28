/**
 * The popup of a `RichTooltip`: UI SDK's tooltip root and content around the title, line, key and body.
 * A chunk of its own, asked for on the first hover or keyboard focus, so a control drawn on first
 * paint costs its handlers only.
 */
import { Tooltip, TooltipContent } from '../ui/base-tooltip'
import { useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { tooltipVariants } from '../ui/tooltip'
import { ChordKeys } from './chord-keys'
import { cn } from './cn'
import { POPUP_GUTTER, TOP_LAYER, useShownWhile } from './popup-place'

export type RichTooltipPopupProps = Pick<
  ComponentProps<typeof TooltipContent>,
  'side' | 'align' | 'sideOffset'
> & {
  anchor: Element | null
  open: boolean
  disabled: boolean
  onClose: () => void
  title: string
  description: string | undefined
  body: ReactNode | undefined
  shortcut: string | undefined
  /** The part's layout classes; the look is the `tooltipVariants` of `ui/tooltip`, ejected or not. */
  className?: string
}

export function RichTooltipPopup({
  anchor,
  open,
  disabled,
  onClose,
  title,
  description,
  body,
  shortcut,
  side,
  align,
  sideOffset,
  className,
}: RichTooltipPopupProps): ReactElement {
  // A chunk that arrives after the delay mounts closed first, so the popup still enters as always.
  const [mounted, setMounted] = useState(false)
  useIsomorphicLayoutEffect(() => setMounted(true), [])
  const [shown, closed] = useShownWhile(mounted && open)
  return (
    <Tooltip
      disabled={disabled}
      open={mounted && open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      onOpenChangeComplete={closed}
    >
      {shown && (
        <TooltipContent
          anchor={anchor}
          {...(side !== undefined && { side })}
          {...(align !== undefined && { align })}
          {...(sideOffset !== undefined && { sideOffset })}
          collisionPadding={POPUP_GUTTER}
          data-name="tooltip"
          className={cn(TOP_LAYER, tooltipVariants(), 'flex flex-col gap-0.5 py-1.5', className)}
        >
          <span className="flex items-center justify-between gap-3">
            <span className="font-medium">{title}</span>
            {shortcut !== undefined && shortcut !== '' && <ChordKeys chord={shortcut} />}
          </span>
          {description !== undefined && (
            <span className="text-muted-foreground">{description}</span>
          )}
          {body !== undefined && body !== null && typeof body !== 'boolean' && (
            <div className="mt-1 flex flex-col gap-0.5 border-t border-border pt-1.5">{body}</div>
          )}
        </TooltipContent>
      )}
    </Tooltip>
  )
}
