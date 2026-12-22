/**
 * The popup of a `RichTooltip`: Base UI's tooltip root and positioner around the title, line, key and body.
 * A chunk of its own, asked for on the first hover or keyboard focus, so a control drawn on first
 * paint costs its handlers only.
 */
import { Tooltip as BaseTooltip } from '../ui/base-tooltip'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { tooltipVariants } from '../ui/tooltip'
import { ChordKeys } from './chord-keys'
import { cn } from './cn'
import { usePopupLandmark } from './popup-landmark'
import { POPUP_POSITIONER, POPUP_POSITIONER_CLASS } from './popup-position'

export type RichTooltipPopupProps = Pick<
  BaseTooltip.Positioner.Props,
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
  const landmark = usePopupLandmark('base.popup.tooltip')
  useIsomorphicLayoutEffect(() => setMounted(true), [])
  return (
    <BaseTooltip.Root
      disabled={disabled}
      open={mounted && open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <BaseTooltip.Portal {...landmark}>
        <BaseTooltip.Positioner
          anchor={anchor}
          {...(side !== undefined && { side })}
          {...(align !== undefined && { align })}
          {...POPUP_POSITIONER}
          sideOffset={sideOffset}
          className={POPUP_POSITIONER_CLASS}
        >
          <BaseTooltip.Popup
            data-slot="tooltip"
            role="tooltip"
            className={cn(tooltipVariants(), 'flex flex-col gap-0.5 py-1.5', className)}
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
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
