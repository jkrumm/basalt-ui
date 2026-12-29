/**
 * A `Conversation` of 500 messages with tables and code, and `window.conv` to do to it what a chat
 * does: send, stream an answer, put older messages in on top, grow something above, leave and return.
 */
import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Conversation, Message, partView } from '../../src/ai'
import type { ConversationPlace } from '../../src/ai'

type Turn = { id: string; from: 'user' | 'assistant'; text: string }

const WORDS = 'the bearing stock of line two runs low before the next delivery arrives'.split(' ')

/** A different height for every message, so nothing can be guessed. */
const prose = (n: number): string =>
  Array.from({ length: 6 + ((n * 37) % 90) }, (_, i) => WORDS[(i + n) % WORDS.length]).join(' ')

const answer = (n: number): string => {
  const rich =
    n % 4 === 1
      ? '| part | stock | due |\n| - | - | - |\n| SKF 6204 | 12 | Monday |\n| SKF 6305 | 3 | Friday |'
      : '```ts\nexport const reorder = (stock: number) => stock < 10\nconst n = 1\n```'
  return `Message ${n}. ${prose(n)}\n\n${rich}`
}

const make = (n: number): Turn => ({
  id: `m${n}`,
  from: n % 2 === 0 ? 'user' : 'assistant',
  text: n % 2 === 0 ? `Message ${n}. ${prose(n).slice(0, 120)}` : answer(n),
})

const COUNT = 500

let items: Turn[] = Array.from({ length: COUNT }, (_, n) => make(n))
let streaming = false
let open = false
let place: ConversationPlace | null = null
let linked: string | undefined
let version = 0
let ruled = false
const tick = (m: Turn) =>
  m.from === 'user'
    ? { label: `Turn ${m.id}`, tone: m.id === 'm4' ? ('brand' as const) : undefined }
    : null
const listeners = new Set<() => void>()
const set = (): void => {
  version += 1
  flushSync(() => listeners.forEach((listen) => listen()))
}

const render = (m: Turn, state: { streaming: boolean }) => (
  <Message from={m.from} streaming={state.streaming}>
    {m.from === 'user'
      ? m.text
      : partView([{ type: 'text', text: m.text }], { settled: !state.streaming })}
  </Message>
)

function App() {
  useSyncExternalStore(
    (listen) => {
      listeners.add(listen)
      return () => listeners.delete(listen)
    },
    () => version,
  )
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      {open && (
        <Conversation
          aria-label="Conversation"
          className="flex-1"
          items={items}
          streaming={streaming}
          defaultPlace={place}
          linkedId={linked}
          ruler={ruled ? tick : undefined}
          onPlaceChange={(next) => (place = next)}
        >
          {render}
        </Conversation>
      )}
      <textarea aria-label="Message" className="m-2 shrink-0 border border-border" />
    </div>
  )
}

let next = COUNT
let older = 0

const conv = {
  /** Mounts, and gives the ms until the frame that shows it has been painted. */
  open: async (): Promise<number> => {
    // A fresh page spends its first frame on its own setup, which is not the conversation's.
    await Promise.all([...document.fonts].map((face) => face.load()))
    await new Promise((frame) => requestAnimationFrame(() => setTimeout(frame, 0)))
    const from = performance.now()
    open = true
    set()
    await new Promise((frame) => requestAnimationFrame(() => setTimeout(frame, 0)))
    return performance.now() - from
  },
  close: () => {
    open = false
    set()
  },
  place: () => place,
  /** 24 exchanges before it opens, the sixth answer far taller than the view. */
  tall: () => {
    items = Array.from({ length: 48 }, (_, n) => make(n))
    items[11] = {
      ...items[11]!,
      text: Array.from({ length: 60 }, (_, i) => `Paragraph ${i}. ${prose(i).slice(0, 80)}`).join(
        '\n\n',
      ),
    }
    set()
  },
  clear: () => {
    items = []
    set()
  },
  /** A ruler on the user turns of the first `count` messages, or of all of them. */
  rule: (count?: number) => {
    ruled = true
    if (count !== undefined) items = items.slice(0, count)
    set()
  },
  link: (id: string) => {
    linked = id
    set()
  },
  send: (text: string) => {
    items = [...items, { id: `m${next++}`, from: 'user', text }]
    set()
  },
  reply: (text: string, live = false) => {
    items = [...items, { id: `m${next++}`, from: 'assistant', text }]
    streaming = live
    set()
  },
  grow: (text: string) => {
    const last = items.at(-1)!
    items = [...items.slice(0, -1), { ...last, text: `${last.text} ${text}` }]
    set()
  },
  settle: () => {
    streaming = false
    set()
  },
  older: (count: number) => {
    const more = Array.from({ length: count }, (_, i) => {
      const n = older + count - i
      return { ...make(n), id: `old${n}` }
    })
    older += count
    items = [...more, ...items]
    set()
  },
}

;(window as unknown as { conv: typeof conv }).conv = conv
createRoot(document.getElementById('root')!).render(<App />)
