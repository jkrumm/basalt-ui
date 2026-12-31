import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { QuestionCard } from './question-card'
import type { QuestionAnswer, QuestionCardProps } from './question-card'

afterEach(cleanup)

const answers = [
  { value: 'later', label: 'After 12 hours' },
  { value: 'each', label: 'Every time' },
]

function card(sent: QuestionAnswer[], over: Partial<QuestionCardProps> = {}) {
  return (
    <QuestionCard
      who="Mail asks"
      question="Ask for the passkey?"
      answers={answers}
      proposed="later"
      onAnswer={(a) => void sent.push(a)}
      {...over}
    />
  )
}

/** The app's side of an answer: the card is told what was chosen. */
function Talk({ sent }: { sent: QuestionAnswer[] }) {
  const [answered, setAnswered] = useState<string>()
  return card(sent, {
    answered,
    onAnswer: (a) => {
      sent.push(a)
      setAnswered('After 12 hours')
    },
  })
}

const key = (k: string, on: Element = document.body) => fireEvent.keyDown(on, { key: k })

describe('QuestionCard', () => {
  test('the proposed answer is chosen, named and sent', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(card(sent, { unanswered: 'No answer: after 12 hours' }))
    const proposed = ui.getByRole('radio', { name: 'After 12 hours' })
    expect(proposed.getAttribute('aria-checked')).toBe('true')
    expect(document.getElementById(proposed.getAttribute('aria-describedby')!)?.textContent).toBe(
      'proposed',
    )
    expect(ui.getByRole('group', { name: 'Ask for the passkey?' })).toBeTruthy()
    expect(ui.getByRole('radiogroup', { name: 'Ask for the passkey?' })).toBeTruthy()
    expect(ui.queryByRole('button', { name: 'Not now' })).toBeNull()
    fireEvent.click(ui.getByRole('button', { name: 'Answer' }))
    expect(sent).toEqual([{ value: 'later' }])
  })

  test('digits pick and Enter sends, but not while another control holds the keys', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(
      <>
        <input aria-label="Message" />
        {card(sent)}
      </>,
    )
    const other = ui.getByRole('textbox', { name: 'Message' })
    key('2', other)
    key('Enter', other)
    expect(sent).toEqual([])
    key('2')
    key('4')
    expect(ui.getByRole('radio', { name: 'Every time' }).getAttribute('aria-checked')).toBe('true')
    key('Enter')
    expect(sent).toEqual([{ value: 'each' }])
  })

  test('two open cards: a key with nothing focused answers neither, a key in one answers it', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(
      <>
        {card(sent)}
        {card(sent, { question: 'Load pictures?' })}
      </>,
    )
    key('Enter')
    expect(sent).toEqual([])
    const second = ui.getByRole('group', { name: 'Load pictures?' })
    key('2', second)
    key('Enter', second)
    expect(sent).toEqual([{ value: 'each' }])
  })

  test('own words: typing chooses them, empty words cannot be sent', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(card(sent))
    const own = ui.getByRole('textbox', { name: 'In your own words' })
    // Tabbing through the field keeps the proposal.
    fireEvent.focus(own)
    expect(ui.getByRole('button', { name: 'Answer' }).hasAttribute('disabled')).toBe(false)
    fireEvent.click(own)
    expect(ui.getByRole('button', { name: 'Answer' }).hasAttribute('disabled')).toBe(true)
    fireEvent.input(own, { target: { value: ' on Fridays ' } })
    key('1', own)
    key('Enter', own)
    expect(sent).toEqual([{ text: 'on Fridays' }])
  })

  test('a failed send says so, keeps the pick and can be sent again', async () => {
    let tries = 0
    const ui = render(
      card([], { onAnswer: () => (++tries === 1 ? Promise.reject(new Error('down')) : undefined) }),
    )
    key('2')
    fireEvent.click(ui.getByRole('button', { name: 'Answer' }))
    await waitFor(() => expect(ui.getByRole('alert').textContent).toContain('did not arrive'))
    expect(ui.getByRole('radio', { name: 'Every time' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(ui.getByRole('button', { name: 'Answer' }))
    expect(tries).toBe(2)
  })

  test('a send that throws at once says so like a rejected one', async () => {
    const ui = render(
      card([], {
        onAnswer: () => {
          throw new Error('offline')
        },
      }),
    )
    key('Enter')
    await waitFor(() => expect(ui.getByRole('alert').textContent).toContain('did not arrive'))
  })

  test('Enter on a focused answer sends it, though the radio takes the key itself', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(card(sent))
    const radio = ui.getByRole('radio', { name: 'Every time' })
    fireEvent.click(radio)
    key('Enter', radio)
    expect(sent).toEqual([{ value: 'each' }])
  })

  test('two matters that differ only in their why keep their own words apart', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(card(sent, { why: 'The upload failed.' }))
    const own = () => ui.getByRole('textbox', { name: 'In your own words' }) as HTMLInputElement
    fireEvent.input(own(), { target: { value: 'tomorrow' } })
    ui.rerender(card(sent, { why: 'The mail failed.' }))
    expect(own().value).toBe('')
    key('Enter')
    expect(sent).toEqual([{ value: 'later' }])
  })

  test('a matter the app names keeps the words while its text moves', () => {
    const ui = render(card([], { matterId: 'one', unanswered: 'In 2 hours.' }))
    const own = () => ui.getByRole('textbox', { name: 'In your own words' }) as HTMLInputElement
    fireEvent.input(own(), { target: { value: 'tomorrow' } })
    ui.rerender(card([], { matterId: 'one', unanswered: 'In 1 hour.' }))
    expect(own().value).toBe('tomorrow')
  })

  test('a draft the app keeps per matter survives unmounting and mounting the card', () => {
    const drafts = new Map<string, string>()
    const sent: QuestionAnswer[] = []
    const kept = (matterId: string) =>
      card(sent, {
        matterId,
        defaultOwnText: drafts.get(matterId),
        onDraftChange: (text) => void drafts.set(matterId, text),
      })
    const own = (ui: ReturnType<typeof render>) =>
      ui.getByRole('textbox', { name: 'In your own words' }) as HTMLInputElement
    const first = render(kept('one'))
    fireEvent.input(own(first), { target: { value: 'tomorrow' } })
    first.rerender(kept('two'))
    expect(own(first).value).toBe('')
    first.unmount()
    const again = render(kept('one'))
    expect(own(again).value).toBe('tomorrow')
    key('Enter')
    expect(sent).toEqual([{ text: 'tomorrow' }])
  })

  test('an untouched card follows a moved proposal, a pick stays with its answer', () => {
    const sent: QuestionAnswer[] = []
    const named = { matterId: 'one' }
    const ui = render(card(sent, named))
    ui.rerender(card(sent, { ...named, proposed: 'each' }))
    key('Enter')
    key('1')
    ui.rerender(card(sent, { ...named, answers: [...answers].reverse() }))
    key('Enter')
    expect(sent).toEqual([{ value: 'each' }, { value: 'later' }])
  })

  test('answered is one line with the answer, holds focus and hears no keys', () => {
    const sent: QuestionAnswer[] = []
    const ui = render(<Talk sent={sent} />)
    fireEvent.click(ui.getByRole('button', { name: 'Answer' }))
    expect(ui.queryByRole('button')).toBeNull()
    expect(ui.getByRole('status').textContent).toBe('Ask for the passkey? After 12 hours')
    expect(document.activeElement).toBe(ui.getByRole('status'))
    key('Enter')
    expect(sent).toHaveLength(1)
  })

  test('a send still on its way holds its own matter only', () => {
    let tries = 0
    const onAnswer = () => {
      tries += 1
      return new Promise<void>(() => {})
    }
    const ui = render(card([], { onAnswer }))
    key('Enter')
    key('Enter')
    expect(tries).toBe(1)
    ui.rerender(card([], { onAnswer, question: 'Load pictures?' }))
    key('Enter')
    expect(tries).toBe(2)
    ui.rerender(card([], { onAnswer }))
    key('Enter')
    expect(tries).toBe(2)
  })

  test('several matters are stepped through and each starts from its own proposal', () => {
    const steps: number[] = []
    const onStep = (n: number) => steps.push(n)
    const ui = render(card([], { step: { current: 1, total: 2, onStep } }))
    expect(ui.getByText('1 of 2')).toBeTruthy()
    expect(ui.getByRole('button', { name: 'Previous question' }).hasAttribute('disabled')).toBe(
      true,
    )
    fireEvent.click(ui.getByRole('button', { name: 'Next question' }))
    expect(steps).toEqual([2])
    key('2')
    ui.rerender(card([], { question: 'Load pictures?', step: { current: 2, total: 2, onStep } }))
    expect(ui.getByRole('radio', { name: 'After 12 hours' }).getAttribute('aria-checked')).toBe(
      'true',
    )
  })
})

describe('QuestionCard reason', () => {
  // happy-dom lays nothing out: stand in for a reason that runs past its two-line box.
  const props = ['scrollHeight', 'clientHeight'] as const
  const own = props.map((p) => Object.getOwnPropertyDescriptor(HTMLParagraphElement.prototype, p))
  const lines = (all: number): void => {
    Object.defineProperty(HTMLParagraphElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => all * 20,
    })
    Object.defineProperty(HTMLParagraphElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 40,
    })
  }
  afterEach(() => {
    props.forEach((p, at) => {
      const before = own[at]
      if (before) Object.defineProperty(HTMLParagraphElement.prototype, p, before)
      else Reflect.deleteProperty(HTMLParagraphElement.prototype, p)
    })
  })

  test('a long one unfolds and folds again, keeping the pick and the words', () => {
    lines(6)
    const ui = render(card([], { why: 'A long reason.' }))
    fireEvent.input(ui.getByRole('textbox'), { target: { value: 'Never' } })
    const more = ui.getByRole('button', { name: 'More' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more)
    expect(ui.getByText('A long reason.').className).not.toContain('line-clamp-2')
    expect((ui.getByRole('textbox') as HTMLInputElement).value).toBe('Never')
    expect(ui.getByRole('radio', { name: 'In your own words' }).getAttribute('aria-checked')).toBe(
      'true',
    )
    fireEvent.click(ui.getByRole('button', { name: 'Less' }))
    expect(ui.getByText('A long reason.').className).toContain('line-clamp-2')
  })

  test('one that fits has no control, and another matter starts folded', () => {
    lines(2)
    const ui = render(card([], { matterId: 'a', why: 'Short.' }))
    expect(ui.queryByRole('button', { name: 'More' })).toBeNull()
    lines(6)
    ui.rerender(card([], { matterId: 'b', why: 'Long.' }))
    fireEvent.click(ui.getByRole('button', { name: 'More' }))
    ui.rerender(card([], { matterId: 'c', why: 'Longer.' }))
    expect(ui.getByRole('button', { name: 'More' }).getAttribute('aria-expanded')).toBe('false')
  })
})
