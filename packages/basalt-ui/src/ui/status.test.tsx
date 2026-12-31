import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { BASALT } from '../tokens'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { Status, Swatch, SwatchButton, statusParts } from './status'

afterEach(cleanup)

describe('status module', () => {
  test('every part carries data-slot and statusParts lists them', () => {
    const { container } = render(
      <>
        <Status>Idle</Status>
        <Swatch color={BASALT.good} />
        <SwatchButton color={BASALT.good} aria-label="Stage" />
      </>,
    )
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    expect(slots).toEqual([...statusParts])
  })

  test('server render keeps the slots', () => {
    expect(renderToString(<Status tone="good">Healthy</Status>)).toContain('data-slot="status"')
  })

  test('Status prints its word and tints the dot by tone', () => {
    const { getByText } = render(
      <>
        <Status tone="bad">Down</Status>
        <Status>Idle</Status>
      </>,
    )
    expect(getByText('Down').parentElement?.className).toContain('before:bg-bad')
    expect(getByText('Idle').parentElement?.className).toContain('before:bg-muted-foreground')
    expect(getByText('Down').className).toContain('break-words')
    expect(getByText('Down').className).not.toContain('truncate')
  })

  test('size="sm" sets the word at the size of a card\'s facts', () => {
    const { container } = render(
      <>
        <Status>Idle</Status>
        <Status size="sm">Stale</Status>
      </>,
    )
    const [md, sm] = [...container.children].map((el) => el.className)
    expect(md).toContain('text-sm')
    expect(sm).toContain('text-xs')
    expect(sm).not.toContain('text-sm')
  })

  test('a long word wraps and the dot stays on its first line', () => {
    const { container } = render(
      <Status tone="warn">A different room now ooooooooooooooooo</Status>,
    )
    const el = container.firstElementChild as HTMLElement
    expect(el.className).not.toContain('whitespace-nowrap')
    expect(el.className).toContain('items-start')
    expect(el.className).toContain('before:mt-[calc(0.5lh_-_0.25rem)]')
  })

  test('truncate keeps the word on one line and cuts it; the full word stays in the text', () => {
    const word = 'A different room now ooooooooooooooooo'
    const { container, getByText } = render(
      <Status tone="warn" truncate>
        {word}
      </Status>,
    )
    const el = container.firstElementChild as HTMLElement
    const text = getByText(word)
    expect(el.className).toContain('min-w-0')
    expect(text.className).toContain('truncate')
    expect(text.className).not.toContain('break-words')
    expect(text.textContent).toBe(word)
    expect(text.closest('[aria-hidden="true"]')).toBeNull()
  })

  test('the default word keeps wrapping and the outer box keeps its own width', () => {
    const { container } = render(
      <Status tone="warn">A different room now ooooooooooooooooo</Status>,
    )
    const el = container.firstElementChild as HTMLElement
    expect(el.className).not.toContain('min-w-0')
    expect(el.firstElementChild?.className).not.toContain('truncate')
  })

  test('SwatchButton is the popover trigger itself, with no wrapper', () => {
    const { getByRole, queryByRole } = render(
      <Popover>
        <PopoverTrigger render={<SwatchButton color={BASALT.warn} aria-label="Stage" />} />
        <PopoverContent aria-label="About the stage">Waiting</PopoverContent>
      </Popover>,
    )
    const dot = getByRole('button', { name: 'Stage' })
    expect(dot.childNodes).toHaveLength(0)
    expect(dot.style.getPropertyValue('--swatch')).toBe('var(--basalt-warn)')
    expect(dot.className).toContain('rounded-full')
    expect(queryByRole('dialog')).toBeNull()
    fireEvent.click(dot)
    expect(dot.getAttribute('aria-expanded')).toBe('true')
    expect(getByRole('dialog').textContent).toContain('Waiting')
  })

  test('Swatch carries its color as a variable and is hidden from assistive tech', () => {
    const { container } = render(<Swatch color={BASALT.good} />)
    const el = container.firstElementChild as HTMLElement
    expect(el.style.getPropertyValue('--swatch')).toBe('var(--basalt-good)')
    expect(el.getAttribute('aria-hidden')).toBe('true')
  })
})
