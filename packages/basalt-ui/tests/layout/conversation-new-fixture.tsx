/**
 * A `Conversation` whose rows are exchanges, as an agent chat draws them: the question, the answer,
 * the open work, the one line a finished turn folds into. `window.conv` plays a turn and marks what
 * is new, and records how far every line on screen moves, frame by frame.
 */
import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Conversation, Message } from '../../src/ai'
import type { ConversationPlace } from '../../src/ai'

type Exchange = {
  id: string
  from?: 'user'
  /** Lines of work shown while the turn runs. */
  work: number
  /** Lines of the answer, 0 while there is none. */
  answer: number
  done: boolean
}

const past = (n: number): Exchange => ({ id: `m${n}`, work: 0, answer: 3 + (n % 4), done: true })

let items: Exchange[] = Array.from({ length: 12 }, (_, n) => past(n))
let answer: string | undefined = 'a11'
let newFrom: string | undefined
let linked: string | undefined
let place: ConversationPlace | null = null
let open = false
let version = 0
const listeners = new Set<() => void>()
const set = (): void => {
  version += 1
  flushSync(() => listeners.forEach((listen) => listen()))
}

const Lines = ({ of, count }: { of: string; count: number }) =>
  Array.from({ length: count }, (_, n) => (
    <p key={n} data-line={`${of}-${n}`}>
      {of} line {n}
    </p>
  ))

const render = (m: Exchange) => (
  <div className="flex min-w-0 flex-col gap-2">
    <Message from="user">
      <p data-line={`q-${m.id}`}>Question {m.id}</p>
    </Message>
    {m.answer > 0 && (
      <div data-anchor={`a${m.id.slice(1)}`} className="flex flex-col">
        <Lines of={`a${m.id.slice(1)}`} count={m.answer} />
      </div>
    )}
    {m.work > 0 && (
      <div className="flex flex-col text-muted-foreground">
        <Lines of={`w${m.id.slice(1)}`} count={m.work} />
      </div>
    )}
    {m.done && <p data-line={`t-${m.id}`}>Worked 4 min</p>}
  </div>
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
          answer={answer}
          newFrom={newFrom}
          newLabel="New since 09:05"
          linkedId={linked}
          defaultPlace={place}
          onPlaceChange={(next) => (place = next)}
        >
          {render}
        </Conversation>
      )}
      <textarea aria-label="Message" className="m-2 shrink-0 border border-border" />
    </div>
  )
}

const painted = (): Promise<unknown> =>
  new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)))

/** The lines inside the view, each with where it stands. */
const onScreen = (): Map<string, number> => {
  const view = document.querySelector('section')!.getBoundingClientRect()
  return new Map(
    [...document.querySelectorAll<HTMLElement>('[data-line]')].flatMap((node) => {
      const box = node.getBoundingClientRect()
      return box.bottom > view.top && box.top < view.bottom
        ? [[node.dataset['line']!, box.top] as const]
        : []
    }),
  )
}

let watching = false
let worst = 0

const change = (id: string, patch: Partial<Exchange>): void => {
  items = items.map((item) => (item.id === id ? { ...item, ...patch } : item))
}

const conv = {
  open: async () => {
    await Promise.all([...document.fonts].map((face) => face.load()))
    open = true
    set()
    await painted()
  },
  place: (next: ConversationPlace) => {
    place = next
  },
  link: (id: string) => {
    linked = id
  },
  /** A new exchange with its work running; `own` is one he has just sent. */
  ask: (id: string, work: number, own = false) => {
    items = [
      ...items,
      { id, ...(own ? { from: 'user' as const } : {}), work, answer: 0, done: false },
    ]
    set()
  },
  /** The answer arrives or grows while the work is still open. */
  write: (id: string, lines: number) => {
    change(id, { answer: lines })
    answer = `a${id.slice(1)}`
    set()
  },
  /** The turn ends: the work folds into its line and the answer stands above it, in one commit. */
  end: (id: string, lines: number) => {
    change(id, { answer: lines, work: 0, done: true })
    answer = `a${id.slice(1)}`
    set()
  },
  mark: (id: string | null) => {
    newFrom = id ?? undefined
    set()
  },
  /** Starts recording how far the lines now on screen move in any painted frame from here on. */
  watch: () => {
    const before = onScreen()
    watching = true
    worst = 0
    const look = (): void => {
      if (!watching) return
      for (const [line, top] of onScreen()) {
        const was = before.get(line)
        if (was === undefined) before.set(line, top)
        else worst = Math.max(worst, Math.abs(top - was))
      }
      requestAnimationFrame(() => setTimeout(look, 0))
    }
    look()
  },
  moved: async (): Promise<number> => {
    for (let frame = 0; frame < 20; frame += 1) await painted()
    watching = false
    return worst
  },
}

;(window as unknown as { conv: typeof conv }).conv = conv
createRoot(document.getElementById('root')!).render(<App />)
