/**
 * How an act says more than its name in a list of lines (a menu, a card's popover): why it cannot be
 * done (the line grey) or what it takes, under the name, and the sign of one sent to a chat. A button
 * takes `reason-tip.tsx`, which carries the tooltip.
 */
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { ChatSign } from './chat-sign'

/**
 * A menu line's texts: the name, and under it the second line. The line takes `aria-labelledby` and
 * `aria-describedby` from `names`, so a screen reader reads the name as the name and the rest as its
 * description. `sign` stands among the line's trailing parts.
 */
export function useActionLine({
  line,
  reason,
  toChat,
}: {
  line: string | undefined
  /** True where the line says why it cannot be done. */
  reason: boolean
  toChat: boolean | undefined
}): {
  names: { 'aria-labelledby'?: string; 'aria-describedby'?: string }
  lines: (label: ReactNode) => ReactNode
  sign: ReactElement | null
} {
  const id = useId()
  const signId = `${id}chat`
  const sign = toChat === true ? <ChatSign id={signId} /> : null
  if (line === undefined) return { names: {}, lines: (label) => label, sign }
  const name = `${id}name`
  const second = `${id}line`
  return {
    names: {
      'aria-labelledby': name,
      'aria-describedby': sign === null ? second : `${second} ${signId}`,
    },
    lines: (label) => (
      <span className="flex min-w-0 flex-1 flex-col items-start text-start">
        <span id={name} className="max-w-full truncate">
          {label}
        </span>
        <span
          id={second}
          data-slot={reason ? 'action-reason' : 'action-note'}
          className="text-xs text-muted-foreground"
        >
          {line}
        </span>
      </span>
    ),
    sign,
  }
}
