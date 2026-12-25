// The DOM comes first: Testing Library reads `document` as it loads (`bunx vitest run` has no preload).
import '../../tests/support/dom-outside-bun'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { createRef, useState } from 'react'
import type { ReactElement } from 'react'
import { SmartInput } from './smart-input'
import type { SmartInputToken, SmartInputTrigger } from './smart-input'

afterEach(cleanup)

const LISTS = ['inbox', 'work', 'home']

/** The app's parser: every `#word` is a list, `!h` a priority. */
function parse(value: string): SmartInputToken[] {
  const tokens: SmartInputToken[] = []
  for (const m of value.matchAll(/#\w+/g)) {
    tokens.push({
      start: m.index,
      end: m.index + m[0].length,
      tone: 'brand',
      label: `List ${m[0]}`,
    })
  }
  for (const m of value.matchAll(/!h\b/g)) {
    tokens.push({ start: m.index, end: m.index + m[0].length, tone: 'warn' })
  }
  return tokens
}

type Log = { submit: string[]; alt: string[]; keys: string[] }

function Harness({ initial = '', log }: { initial?: string; log: Log }): ReactElement {
  const [value, setValue] = useState(initial)
  const triggers: SmartInputTrigger[] = [
    {
      char: '#',
      options: (q) =>
        LISTS.filter((l) => l.startsWith(q)).map((l) => ({ id: l, label: l, hint: 'list' })),
      onPick: (option, range) =>
        `${value.slice(0, range.start)}#${option.label} ${value.slice(range.end).trimStart()}`,
    },
  ]
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- records what bubbles out of the field
    <div onKeyDown={(event) => log.keys.push(event.key)}>
      <SmartInput
        aria-label="Add a task"
        value={value}
        onValueChange={setValue}
        tokens={parse(value)}
        triggers={triggers}
        trailing="Tomorrow"
        onSubmit={(v) => log.submit.push(v)}
        onSubmitAlt={(v) => log.alt.push(v)}
      />
    </div>
  )
}

function setup(initial = ''): { input: HTMLInputElement; log: Log } {
  const log: Log = { submit: [], alt: [], keys: [] }
  render(<Harness initial={initial} log={log} />)
  const input = screen.getByRole('combobox', { name: 'Add a task' }) as HTMLInputElement
  act(() => input.focus())
  return { input, log }
}

/** Types the whole new value with the caret at its end, as a keystroke or a paste leaves it. */
const type = async (input: HTMLInputElement, value: string): Promise<void> => {
  // Async: the list's positioner settles in a later tick.
  await act(async () => {
    fireEvent.change(input, { target: { value } })
  })
}

const listbox = (): HTMLElement | null => screen.queryByRole('listbox')
const optionNames = (): string[] => screen.queryAllByRole('option').map((o) => o.textContent ?? '')

describe('SmartInput', () => {
  test('a token tints its span', () => {
    const { input } = setup('buy #work !h')
    const brand = document.querySelector('[data-tone="brand"]')
    expect(brand?.textContent).toBe('#work')
    expect(brand?.className).toContain('bg-brand/15')
    expect(document.querySelector('[data-tone="warn"]')?.textContent).toBe('!h')
    const described = input.getAttribute('aria-describedby')
    expect(described === null ? '' : document.getElementById(described)?.textContent).toBe(
      'List #work',
    )
    expect(screen.getByText('Tomorrow')).toBeTruthy()
  })

  test('a trigger character at a word start opens the list and typing filters it', async () => {
    const { input } = setup()
    await type(input, 'buy #')
    expect(listbox()).toBeTruthy()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(optionNames()).toEqual(['inboxlist', 'worklist', 'homelist'])
    await type(input, 'buy #w')
    expect(optionNames()).toEqual(['worklist'])
  })

  test('a trigger character inside a word opens nothing', async () => {
    const { input } = setup()
    await type(input, 'issue#')
    expect(listbox()).toBeNull()
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  test('ArrowDown and ArrowUp move the highlight and wrap', async () => {
    const { input } = setup()
    await type(input, '#')
    const selected = (): string | null => input.getAttribute('aria-activedescendant')
    const first = selected()
    expect(document.getElementById(first ?? '')?.textContent).toBe('inboxlist')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(document.getElementById(selected() ?? '')?.textContent).toBe('worklist')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(document.getElementById(selected() ?? '')?.textContent).toBe('homelist')
  })

  test('Tab picks the highlighted option', async () => {
    const { input, log } = setup()
    await type(input, 'buy #')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input.value).toBe('buy #work ')
    expect(input.selectionStart).toBe(10)
    await waitFor(() => expect(listbox()).toBeNull())
    expect(log.submit).toEqual([])
  })

  test('Enter picks the highlighted option and does not submit', async () => {
    const { input, log } = setup()
    await type(input, 'buy #ho')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input.value).toBe('buy #home ')
    expect(log.submit).toEqual([])
  })

  test('a press on an option picks it', async () => {
    const { input } = setup()
    await type(input, '#')
    fireEvent.click(screen.getByRole('option', { name: /inbox/ }))
    expect(input.value).toBe('#inbox ')
  })

  test('Escape closes the list and keeps the text', async () => {
    const { input, log } = setup()
    await type(input, 'call #in')
    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect(listbox()).toBeNull())
    expect(input.value).toBe('call #in')
    expect(log.keys).not.toContain('Escape')
    // The closed list does not swallow Enter: it submits.
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(log.submit).toEqual(['call #in'])
  })

  test('a pasted trigger word opens its list after Escape closed the one before', async () => {
    const { input } = setup()
    await type(input, '#in')
    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect(listbox()).toBeNull())
    await type(input, '#wo')
    expect(optionNames()).toEqual(['worklist'])
  })

  test('a closed list stays closed while the reader types on or deletes along its word', async () => {
    const { input } = setup()
    await type(input, '#in')
    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect(listbox()).toBeNull())
    await type(input, '#inb')
    expect(listbox()).toBeNull()
    await type(input, '#i')
    expect(listbox()).toBeNull()
  })

  test('Enter submits and Shift+Enter submits the alternative when no list is open', () => {
    const { input, log } = setup('buy milk')
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(log.submit).toEqual(['buy milk'])
    expect(log.alt).toEqual(['buy milk'])
  })

  test('an IME Enter does not submit', () => {
    const { input, log } = setup('nihon')
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    expect(log.submit).toEqual([])
  })

  test('an IME Enter does not pick from an open list', async () => {
    const { input } = setup()
    await type(input, '#')
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    expect(input.value).toBe('#')
    expect(listbox()).toBeTruthy()
  })

  test('a pasted value is painted and opens the list of the word at the caret', async () => {
    const { input } = setup()
    fireEvent.paste(input)
    await type(input, 'call mom #wo')
    expect(document.querySelector('[data-tone="brand"]')?.textContent).toBe('#wo')
    expect(optionNames()).toEqual(['worklist'])
  })

  test('a long value that scrolls moves the painted layer with it', () => {
    const { input } = setup(`${'very long task '.repeat(20)}#work`)
    const track = document.querySelector<HTMLElement>('[data-smart-input-track]')
    input.scrollLeft = 240
    fireEvent.scroll(input)
    expect(track?.style.transform).toBe('translateX(-240px)')
    expect(document.querySelector('[data-tone="brand"]')?.textContent).toBe('#work')
  })

  test('a ref focuses the input', () => {
    const ref = createRef<HTMLInputElement>()
    render(
      <SmartInput ref={ref} aria-label="Add a task" value="" onValueChange={() => undefined} />,
    )
    const input = screen.getByRole('textbox', { name: 'Add a task' })
    expect(ref.current).toBe(input)
    act(() => ref.current?.focus())
    expect(document.activeElement).toBe(input)
  })
})

test('Shift+Tab with the list open moves back instead of picking', async () => {
  const { input } = setup()
  await type(input, '#wo')
  expect(listbox()).not.toBeNull()
  // fireEvent returns false when the key's default was prevented.
  expect(fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })).toBe(true)
  expect(input.value).toBe('#wo')
})
