/**
 * A button that cannot be used now: grey, its reason in its tip. Apart from `action-reason.tsx`, so
 * a menu carries no tooltip.
 */
import { useId } from 'react'
import type { ReactElement } from 'react'
import { chunk, useChunk } from './use-chunk'

/** The tip is a chunk of its own, asked for only once a button has a reason. */
const TIP = chunk(() => import('./rich-tooltip'))

/** A `Button` with a reason: grey and inert, yet focused and hovered so the reason can be read. */
export const REASON_BUTTON = {
  disabled: true,
  focusableWhenDisabled: true,
  className: 'data-disabled:pointer-events-auto',
} as const

/**
 * A button whose reason is its tip: `children` draws the control, and with a reason it stands in a
 * tooltip on hover and keyboard focus and is described by the same words for a screen reader. The
 * control stays focusable and runs nothing: the caller marks it `aria-disabled`.
 */
export function ReasonTip({
  title,
  reason,
  children,
}: {
  title: string
  reason: string | undefined
  children: (describe: { 'aria-describedby'?: string }) => ReactElement
}): ReactElement {
  const id = useId()
  const tip = useChunk(TIP, reason !== undefined)
  if (reason === undefined) return children({})
  const control = children({ 'aria-describedby': id })
  return (
    <>
      {tip === undefined ? (
        control
      ) : (
        <tip.RichTooltip title={title} description={reason}>
          {control}
        </tip.RichTooltip>
      )}
      <span id={id} hidden>
        {reason}
      </span>
    </>
  )
}
