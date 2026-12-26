---
name: chat-thread
use-when: an AI chat thread: streamed replies through Message and partView, the Composer, one live region, Conversation keeping the reader's place
---

The parts ship in `basalt-ui/ai`: `Message` draws a turn (a capped bubble for the person, the full measure for the reply), `partView` its parts with the reasoning folded into one trace, `Conversation` the scroller, `Composer` the box. This file wires them to the AI SDK. `Conversation` handles scrolling and reading replies aloud, so your app writes no scroll code and no live region. Key `Thread` by chat. `Conversation` keeps the reader's place (sent message near the top, following at the end, a button back down) and reads each new reply out once to a screen reader. `Thread` owns the `Chat` in `useState` (never module scope) and hands it to `useChat`; `status` and `stop` go to the `Composer` as they are, and `onSend` throws when the POST failed, so the draft comes back. A stream that fails after the reply began draws `useChat`'s `error` as one line above the box. `data-state` and `aria-busy` mark the streaming turn. Hide streaming UI with CSS, never `<Activity>`. Mount `Thread` in a flex column of bounded height. Seed `history` from the loader before the Chat exists. A refetch that lands mid-stream is held and reloaded when `status` is `ready`: its payload predates the reply and would drop it. Never assign `chat.messages` mid-stream.

```tsx
import { Chat, useChat } from '@ai-sdk/react' // basalt-agent-allow: the Chat is owned here
import type { ChatTransport, UIMessage } from 'ai'
import { Composer, Conversation, Message, partView } from 'basalt-ui/ai'
import { Status } from 'basalt-ui/ui/status'
import { useState } from 'react'

type Props = { transport: ChatTransport<UIMessage>; history?: UIMessage[] }

/** At module scope, so `Conversation` redraws only the messages that changed. */
const turn = (m: UIMessage, { streaming }: { streaming: boolean }) => (
  <div data-state={streaming ? 'streaming' : 'settled'} aria-busy={streaming}>
    <Message from={m.role === 'user' ? 'user' : 'assistant'} streaming={streaming}>
      {partView(m.parts, { settled: !streaming })}
    </Message>
  </div>
)

export function Thread({ transport, history = [] }: Props) {
  const [chat] = useState(() => new Chat({ transport, messages: history }))
  const { messages, status, error, sendMessage, stop } = useChat({
    chat,
    experimental_throttle: 100,
  })
  const last = messages.at(-1)

  async function onSend({ text }: { text: string }) {
    await sendMessage({ text })
    if (chat.error && chat.lastMessage?.role === 'user') throw chat.error // the POST failed
  }

  return (
    <>
      <Conversation
        aria-label="Conversation"
        className="flex-1"
        items={messages}
        streaming={status === 'streaming'}
      >
        {turn}
      </Conversation>
      <div className="p-3">
        {error && last?.role === 'assistant' && <Status tone="bad">{error.message}</Status>}
        <Composer aria-label="Message" status={status} onStop={() => void stop()} onSend={onSend} />
      </div>
    </>
  )
}
```
