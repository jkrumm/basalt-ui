import type { ReactElement } from 'react'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'

/** The sign of an act that is sent to a chat (`Action.toChat`): a speech bubble, named for a screen reader. */
export function ChatSign({ id }: { id?: string | undefined }): ReactElement {
  const t = useMessages(common)
  return (
    <span id={id} data-slot="action-chat" className="inline-flex shrink-0 text-muted-foreground">
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
        <path
          d="M2.5 3.5h11v7.5H7l-3 2.5v-2.5H2.5z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className="sr-only">{t('common.sentToChat')}</span>
    </span>
  )
}
