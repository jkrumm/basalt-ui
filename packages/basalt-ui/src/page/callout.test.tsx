/**
 * `Callout` — a thin mapping onto `Alert`: the kind picks the tone, the title is the alert's title,
 * and a title-less callout still names its kind for assistive tech.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Callout } from './callout'

afterEach(cleanup)

describe('className reaches the root', () => {
  test('className is appended, never a replacement, and the title renders', () => {
    const { container } = render(
      <Callout tone="warn" title="Heads up" className="my-callout">
        <p>Rate-limited.</p>
      </Callout>,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.classList.contains('my-callout')).toBe(true)
    expect(root.getAttribute('data-slot')).toBe('alert')
    expect(screen.getByText('Heads up')).toBeDefined()
  })

  test('no className and no style leave the root without a style attr', () => {
    const { container } = render(<Callout>body</Callout>)
    const root = container.firstElementChild as HTMLElement
    expect(root.getAttribute('style')).toBeNull()
    expect(root.textContent).toBe('Infobody')
  })

  test('a title replaces the kind word — the body always renders', () => {
    const { container } = render(<Callout title="Note">body</Callout>)
    expect(container.querySelector('[data-callout-kind-word]')).toBeNull()
    expect(container.textContent).toBe('Notebody')
  })
})

describe('a title-less callout still names its kind, so it is never tint-only', () => {
  const KINDS = [
    ['info', 'Info'],
    ['good', 'Success'],
    ['warn', 'Warning'],
    ['bad', 'Error'],
  ] as const

  for (const [kind, word] of KINDS) {
    test(kind, () => {
      const { container } = render(<Callout tone={kind}>body</Callout>)
      expect(container.querySelector('[data-callout-kind-word]')?.textContent).toBe(word)
    })
  }
})

describe('the kind maps onto the alert tone', () => {
  const TONES = [
    ['info', 'status', 'bg-info-tint'],
    ['good', 'status', 'bg-good-tint'],
    ['warn', 'alert', 'bg-warn-tint'],
    ['bad', 'alert', 'bg-bad-tint'],
  ] as const

  for (const [kind, role, tint] of TONES) {
    test(kind, () => {
      render(<Callout tone={kind}>body</Callout>)
      expect(screen.getByRole(role).className).toContain(tint)
    })
  }
})

describe('tone', () => {
  test('takes the tone of Alert', () => {
    render(<Callout tone="bad">body</Callout>)
    expect(screen.getByRole('alert').className).toContain('bg-bad-tint')
  })

  test('a plain note takes no screen-reader word', () => {
    const { container } = render(<Callout tone="neutral">body</Callout>)
    expect(container.querySelector('[data-callout-kind-word]')).toBeNull()
  })
})

const folded = (fold: 'open' | 'closed') =>
  render(
    <Callout title="Details" fold={fold}>
      <p>Hidden body.</p>
    </Callout>,
  ).container

describe('fold', () => {
  test('a closed callout keeps the body in the DOM under a summary', () => {
    const container = folded('closed')
    expect(container.querySelector('details')?.open).toBe(false)
    expect(container.querySelector('summary')?.textContent).toBe('Details')
    expect(container.querySelector('details p')?.textContent).toBe('Hidden body.')
  })

  test('fold="open" starts open, and the summary toggles it', () => {
    const container = folded('open')
    const details = container.querySelector('details')!
    expect(details.open).toBe(true)
    fireEvent.click(container.querySelector('summary')!)
    expect(details.open).toBe(false)
  })

  test('without a title the tone word is the visible line', () => {
    const { container } = render(
      <Callout tone="warn" fold="closed">
        body
      </Callout>,
    )
    expect(container.querySelector('summary')?.textContent).toBe('Warning')
    expect(container.querySelector('[data-callout-kind-word]')).toBeNull()
  })
})
