---
name: Conversation
use when: 'the thread of a chat: messages that arrive, stream and grow while someone reads them'
never when: 'the rows are records of one height (VirtualList) or a finished document (Prose)'
instead: [VirtualList]
subpath: basalt-ui/ai
peers: []
slots: [ai-conversation, ai-conversation-latest]
---

# Conversation

The messages of one conversation in a scroller that keeps the reader where he is: at the end it
follows, after his own send his message stands near the top, scrolled up nothing moves and a
button counts what is new. Key it by conversation.

## Signature

```ts
Conversation<T extends ConversationItem>({ "aria-label": label, items, children, streaming, defaultPlace, linkedId, onPlaceChange, ruler, className, }: ConversationProps<T>): ReactElement
  aria-label: string
  items: readonly T[]  // The messages, oldest first
  children: (item: T, state: { streaming: boolean; }) => ReactNode  // Draws one message, usually a `Message`
  streaming?: boolean  // True while the last message is still being written; it is read out once it is done
  defaultPlace?: ConversationPlace | null  // Where it opens: a kept place
  linkedId?: string  // A link to one message: it opens there, and goes there again whenever the id changes
  ruler?: ((item: T) => ConversationTick | null)  // A tick beside the conversation for each message this returns one for; a press goes to the message and the tick of the one being read is dark
  onPlaceChange?: ((place: ConversationPlace | null) => void)  // Where the reader stands, as he scrolls; `null` is at the end
  className?: string  // Layout only (`flex-1`, `max-h-96`): it needs a bounded height to scroll in
```

`ConversationItem`, `ConversationPlace`, `ConversationProps`, `ConversationTick` import from `basalt-ui/ai`: `import type { ConversationItem, ConversationPlace, ConversationProps, ConversationTick } from 'basalt-ui/ai'`.

## Example

```tsx
<Conversation aria-label="Conversation" items={messages} streaming={busy} className="flex-1">
  {(m, { streaming }) => <Message from={m.role} streaming={streaming}>{partView(m.parts)}</Message>}
</Conversation>
```
