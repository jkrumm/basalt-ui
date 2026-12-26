// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:chat-thread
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
        // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
        aria-label="Conversation"
        className="flex-1"
        items={messages}
        streaming={status === 'streaming'}
      >
        {turn}
      </Conversation>
      <div className="p-3">
        {error && last?.role === 'assistant' && <Status tone="bad">{error.message}</Status>}
        {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
        <Composer aria-label="Message" status={status} onStop={() => void stop()} onSend={onSend} />
      </div>
    </>
  )
}
// #endregion

// ── The thread fixture (layout test and one-look; not part of the recipe) ─────────────────────

const seed = (id: string, role: UIMessage['role'], text: string): UIMessage => ({
  id,
  role,
  parts: [{ type: 'text', text }],
})

/** Five seeded messages: markdown, a code fence and a list, so the fixture is not one line. */
export const threadFixture: UIMessage[] = [
  seed('h1', 'user', 'What changed in the last release?'),
  seed(
    'h2',
    'assistant',
    '## Release notes\n\nThree things changed:\n\n- the **scroller** pins during a stream\n- the composer keeps your draft on a failed send\n- one live region announces the settled reply',
  ),
  seed('h3', 'user', 'Show the config.'),
  seed('h4', 'assistant', 'Here it is:\n\n```ts\nexport const config = { throttle: 100 }\n```'),
  seed('h5', 'user', 'Thanks. Now stream a long answer.'),
]

const PLAN = [
  '## Heading',
  'A paragraph of words that wraps over a few lines on a phone and keeps growing.',
  '- first item\n- second item\n- third item',
  'Another paragraph with `inline code` and **bold** words in it.',
  '```ts\nconst a = 1\nconst b = 2\n```',
]
// Word by word, spaces kept, so each tick is one small delta of valid markdown.
const WORDS = PLAN.join('\n\n').split(/(?<= )/)

/** `pauseAfter`: hold the stream still once that many words went out, until the test clears it (read each tick). */
export type MockOptions = { tickMs?: number; ticks?: number; fail?: boolean; pauseAfter?: number }

/** A transport that streams synthetic markdown, one word per tick; read lazily, so a test can tune it. */
export function mockTransport(opts: MockOptions = {}): ChatTransport<UIMessage> {
  return {
    sendMessages: async ({ abortSignal }) => {
      const { tickMs = 100, ticks = 900, fail = false } = opts
      if (fail) throw new Error('the POST failed')
      return new ReadableStream<import('ai').UIMessageChunk>({
        start(controller) {
          let i = 0
          controller.enqueue({ type: 'start', messageId: `a-${Date.now()}` })
          controller.enqueue({ type: 'text-start', id: 't' })
          const timer = setInterval(() => {
            if (opts.pauseAfter !== undefined && i >= opts.pauseAfter) return
            if (abortSignal?.aborted || i >= ticks) {
              clearInterval(timer)
              controller.enqueue({ type: 'text-end', id: 't' })
              controller.enqueue({ type: 'finish' })
              controller.close()
              return
            }
            const wrap = i > 0 && i % WORDS.length === 0 ? '\n\n' : ''
            controller.enqueue({
              type: 'text-delta',
              id: 't',
              delta: wrap + WORDS[i % WORDS.length],
            })
            i++
          }, tickMs)
        },
      })
    },
    reconnectToStream: async () => null,
  }
}
