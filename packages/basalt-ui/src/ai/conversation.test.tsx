/**
 * `Conversation` without a layout: which messages are new, what is read out and how often, and
 * that a long history opens on its end. Where it stands is measured in real engines
 * (tests/layout/conversation*.layout.test.ts).
 */
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Conversation } from './conversation'
import type { ConversationItem } from './conversation'
import { appendedTo } from './conversation-scroll'
import { Message } from './message'

afterEach(cleanup)

type Turn = ConversationItem & { from: 'user' | 'assistant'; text: string }

const turn = (n: number, from: Turn['from'] = n % 2 ? 'assistant' : 'user'): Turn => ({
  id: `m${n}`,
  from,
  text: `message ${n}`,
})

const thread = (items: readonly Turn[], streaming = false) => (
  <Conversation aria-label="Conversation" items={items} streaming={streaming}>
    {(m: Turn, state) => (
      <Message from={m.from} streaming={state.streaming}>
        {m.text}
      </Message>
    )}
  </Conversation>
)

const said = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('[aria-live="polite"] p')].map((p) => p.textContent ?? '')

describe('appendedTo', () => {
  test('tells new messages from older ones put in on top and from another conversation', () => {
    expect(appendedTo([], ['a', 'b'])).toEqual([])
    expect(appendedTo(['a', 'b'], ['a', 'b', 'c', 'd'])).toEqual(['c', 'd'])
    expect(appendedTo(['a', 'b'], ['x', 'a', 'b'])).toEqual([])
    expect(appendedTo(['a', 'b'], ['y', 'z'])).toEqual([])
  })
})

describe('Conversation', () => {
  test('names its scroller for scroll restoration, anew at each mount', () => {
    const ids = [0, 1].map(() => {
      const view = render(thread([turn(0)]))
      const id = view.container.querySelector('section')!.getAttribute('data-scroll-restoration-id')
      view.unmount()
      return id
    })
    expect(ids[0]).toStartWith('ai-conversation-')
    expect(ids[1]).not.toBe(ids[0])
  })

  test('reads a new reply out once, when it is whole, and neither history nor the own message', () => {
    const first = [turn(0), turn(1)]
    const view = render(thread(first))
    expect(said(view.container)).toEqual([])
    view.rerender(thread([...first, turn(2)]))
    view.rerender(thread([...first, turn(2), turn(3)], true))
    expect(said(view.container)).toEqual([])
    view.rerender(thread([...first, turn(2), turn(3)]))
    view.rerender(thread([turn(-1), ...first, turn(2), turn(3)]))
    expect(said(view.container)).toEqual(['message 3'])
  })

  test('after an empty mount a first send with its whole reply is new, a longer history is not', () => {
    const sent = render(thread([]))
    sent.rerender(thread([turn(0), turn(1)]))
    expect(said(sent.container)).toEqual(['message 1'])
    cleanup()
    const greeted = render(thread([]))
    greeted.rerender(thread([turn(1)]))
    expect(said(greeted.container)).toEqual(['message 1'])
    cleanup()
    const loaded = render(thread([]))
    loaded.rerender(thread([turn(0), turn(1), turn(2), turn(3)]))
    expect(said(loaded.container)).toEqual([])
  })

  test('a long history opens on its end and fills the older messages in after', async () => {
    const items = Array.from({ length: 80 }, (_, n) => turn(n))
    const view = render(thread(items))
    const rows = () => view.container.querySelectorAll('[data-message-id]')
    expect(rows()).toHaveLength(30)
    expect(rows()[29]?.getAttribute('data-message-id')).toBe('m79')
    await waitFor(() => expect(rows()).toHaveLength(80))
    expect(said(view.container)).toEqual([])
  })
})
