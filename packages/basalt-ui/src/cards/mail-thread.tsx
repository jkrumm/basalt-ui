/**
 * `MailThread`: one conversation in a mailbox's reader. Every message but the open one is a single
 * row (face, sender, preview, day); one opens at a time, the latest at first; an open message shows
 * its body and its attachments as file cards, and the reply sits under the thread.
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import { lists } from '../core/messages/lists'
import { useMessages } from '../core/messages/use-messages'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../ui/accordion'
import { Avatar } from '../ui/avatar'
import type { AvatarEntry } from '../ui/avatar'
import { buttonVariants } from '../ui/button'
import { faceOf } from './mail-list'

/** A file sent with a message. */
export type MailAttachment = {
  /** Keys the file card. Without it the card is keyed by the name and its place, so two files of one name both draw. */
  id?: string | undefined
  name: string
  /** The file's kind as the reader names it: `PDF`, `XLSX`. */
  kind: string
  /** The size in bytes. */
  size: number
  /** Where it downloads from; without it the card has no download button. */
  href?: string | undefined
}

/** One message of the conversation. */
export type MailMessage = {
  /** Unique and stable within the thread. */
  id: string
  from: AvatarEntry & {
    /** The sender's address, printed beside the name once the message is open. */
    address?: string | undefined
  }
  /** Who it went to, as the reader should read it: `to me`, `to Purchasing`. */
  to?: string | undefined
  at: Date | number
  /** Plain text; line breaks are kept. Also the preview's source, so it stays required where `content` draws the message. */
  body: string
  /** Draws the open message in place of the `body` paragraph: the caller's own sanitised HTML frame, say. */
  content?: ReactNode
  /** The line a closed message shows. Default the body's first line that is not empty. */
  preview?: string | undefined
  attachments?: readonly MailAttachment[] | undefined
}

export type MailThreadProps = {
  /** Names the thread for assistive tech: the subject. */
  label: string
  /** Oldest first. */
  messages: readonly MailMessage[]
  /** The message open at first. Default the latest. */
  defaultActive?: string | undefined
  /** The reply under the thread's card: the reply buttons, or an open composer. */
  reply?: ReactNode
  /** Content under an open message's body and attachments, given that message: a disclosure of the full mail, say. Nothing renders where it returns `undefined`, `null` or `false`. */
  detail?: ((message: MailMessage) => ReactNode) | undefined
}

/** The day of a message: the year too when it is not this year, so an old thread does not read as one year. */
function dayOf(f: ReturnType<typeof useFormat>, at: Date | number): string {
  return f.date(at, f.year(at) === f.year(Date.now()) ? 'day' : 'short')
}

function FileCard({ file }: { file: MailAttachment }): ReactElement {
  const f = useFormat()
  const t = useMessages(lists)
  return (
    <li
      data-slot="mail-attachment"
      className="flex h-15 w-72 max-w-full min-w-0 items-center gap-3 rounded-chip border border-border bg-card px-3"
    >
      <svg
        viewBox="0 0 16 16"
        className="size-icon shrink-0 text-muted-foreground"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9.5 1.75H4.25a1 1 0 00-1 1v10.5a1 1 0 001 1h7.5a1 1 0 001-1V4.75l-3.25-3zM9.5 1.75v3h3.25"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm text-foreground">{file.name}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {file.kind} · {f.bytes(file.size)}
        </span>
      </span>
      {file.href !== undefined && (
        <a
          href={file.href}
          download={file.name}
          aria-label={t('lists.mailDownload', file.name)}
          className={buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' })}
        >
          <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
            <path
              d="M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13.5h10"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      )}
    </li>
  )
}

/**
 * A conversation in a reader: one card of messages in a column, oldest first. A message that is not
 * open is one row of face, sender, a line of its text and its day; opening one closes the one that
 * was open, and the latest is open at first. The open message shows the sender's address, who it
 * went to, the full time, the body with its line breaks (or the node a message passes as `content`, which replaces it) and the attachments as file cards with a
 * download. `detail` adds a node under each open message's body and attachments (a "show full
 * mail" disclosure, say); it is given the message it belongs to. `reply` sits under the thread's
 * card: the reply buttons, or an inline composer once the reader replies.
 *
 * @useWhen a reader shows one mail conversation, or any thread of long messages where one is read at a time
 * @neverWhen short chat messages that are all read at once (use the chat parts' Message), or a feed of events (use EventList)
 * @instead MailList, Message
 *
 * @example
 * <MailThread key={thread.id} label={thread.subject} messages={thread.messages} reply={<ReplyBar />} />
 */
export function MailThread({
  label,
  messages,
  defaultActive,
  reply,
  detail,
}: MailThreadProps): ReactElement {
  const f = useFormat()
  const latest = messages.at(-1)?.id
  const [open, setOpen] = useState<string[]>(() => {
    const first = defaultActive ?? latest
    return first === undefined ? [] : [first]
  })
  return (
    <section aria-label={label} data-slot="mail-thread" className="flex min-w-0 flex-col gap-3">
      <div
        data-surface="card"
        className="min-w-0 overflow-clip rounded-card bg-card-face shadow-card"
      >
        <Accordion
          value={open}
          onValueChange={(next) => setOpen(next.map(String))}
          className="min-w-0"
        >
          {messages.map((m, index) => {
            const isOpen = open.includes(m.id)
            const extra = isOpen ? detail?.(m) : undefined
            return (
              <AccordionItem key={m.id} value={m.id} render={<div data-slot="mail-message" />}>
                <AccordionTrigger
                  className={cn(
                    'min-h-12 w-full min-w-0 gap-3 rounded-none px-4 focus-visible:-outline-offset-2',
                    isOpen && 'py-3',
                    // The card clips: a row on its edge takes its corners, or the focus ring is cut.
                    index === 0 && 'rounded-t-card',
                    index === messages.length - 1 && !isOpen && 'rounded-b-card',
                  )}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar {...faceOf(m.from)} size="md" aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span
                        className={cn('flex min-w-0 items-baseline gap-x-2', isOpen && 'flex-wrap')}
                      >
                        <span className="truncate text-sm font-medium text-foreground">
                          {m.from.name}
                        </span>
                        {isOpen && m.from.address !== undefined && (
                          <span className="truncate text-xs font-normal text-muted-foreground">
                            {m.from.address}
                          </span>
                        )}
                      </span>
                      {isOpen ? (
                        <span className="text-xs font-normal wrap-anywhere text-muted-foreground tabular-nums">
                          {m.to !== undefined && `${m.to} · `}
                          <span className="whitespace-nowrap">
                            {`${dayOf(f, m.at)}, ${f.time(m.at)}`}
                          </span>
                        </span>
                      ) : (
                        <span className="truncate text-xs font-normal text-muted-foreground">
                          {m.preview ?? m.body.split('\n').find((line) => line.trim() !== '') ?? ''}
                        </span>
                      )}
                    </span>
                    {!isOpen && (
                      <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
                        {dayOf(f, m.at)}
                      </span>
                    )}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="flex flex-col gap-4 ps-12 pe-2 pt-1 pb-3">
                    {m.content !== undefined ? (
                      <div data-slot="mail-message-content" className="min-w-0">
                        {m.content}
                      </div>
                    ) : (
                      <p className="m-0 text-sm/6 whitespace-pre-line text-foreground">{m.body}</p>
                    )}
                    {m.attachments !== undefined && m.attachments.length > 0 && (
                      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                        {m.attachments.map((file, at) => (
                          <FileCard key={file.id ?? `${file.name}#${at}`} file={file} />
                        ))}
                      </ul>
                    )}
                    {extra !== undefined && extra !== null && extra !== false && (
                      <div data-slot="mail-message-detail">{extra}</div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      </div>
      {reply !== undefined && <div data-slot="mail-thread-reply">{reply}</div>}
    </section>
  )
}
