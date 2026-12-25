---
name: MailThread
use when: 'a reader shows one mail conversation, or any thread of long messages where one is read at a time'
never when: 'short chat messages that are all read at once (use the chat parts'' Message), or a feed of events (use EventList)'
instead: [MailList, Message]
subpath: basalt-ui/cards
peers: []
slots: [mail-attachment, mail-message, mail-message-content, mail-message-detail, mail-thread, mail-thread-reply]
---

# MailThread

A conversation in a reader: one card of messages in a column, oldest first. A message that is not
open is one row of face, sender, a line of its text and its day; opening one closes the one that
was open, and the latest is open at first. The open message shows the sender's address, who it
went to, the full time, the body with its line breaks (or the node a message passes as `content`, which replaces it) and the attachments as file cards with a
download. `detail` adds a node under each open message's body and attachments (a "show full
mail" disclosure, say); it is given the message it belongs to. `reply` sits under the thread's
card: the reply buttons, or an inline composer once the reader replies.

## Signature

```ts
MailThread({ label, messages, defaultActive, reply, detail, }: MailThreadProps): ReactElement
  label: string  // Names the thread for assistive tech: the subject
  messages: readonly MailMessage[]  // Oldest first
  defaultActive?: string  // The message open at first
  reply?: ReactNode  // The reply under the thread's card: the reply buttons, or an open composer
  detail?: ((message: MailMessage) => ReactNode)  // Content under an open message's body and attachments, given that message: a disclosure of the full mail, say
```

`MailMessage`, `MailThreadProps` import from `basalt-ui/cards`: `import type { MailMessage, MailThreadProps } from 'basalt-ui/cards'`.

## Example

```tsx
<MailThread key={thread.id} label={thread.subject} messages={thread.messages} reply={<ReplyBar />} />
```
