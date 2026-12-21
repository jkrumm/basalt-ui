import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, jest } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { defineGlossary, InfoHint, infoHintParts } from './info-hint'

afterEach(cleanup)

const { InfoHint: Hint } = defineGlossary({
  errand: 'A step only a person can do.',
  'held signal': 'A signal waiting on a decision.',
})

/** The panel a glyph targets. Opening is the browser's popover and the layout suite's to prove. */
const panelOf = (glyph: HTMLElement): HTMLElement => {
  const panel = document.getElementById(glyph.getAttribute('popovertarget') ?? '')
  if (panel === null) throw new Error('the glyph targets no panel')
  return panel
}

describe('InfoHint', () => {
  test('it renders one named glyph that targets a native popover, so a press needs no script', () => {
    render(<InfoHint label="Net revenue">After refunds.</InfoHint>)
    const glyph = screen.getByRole('button', { name: 'What Net revenue means' })
    expect(glyph.getAttribute('data-slot')).toBe('info-hint')
    expect(glyph.getAttribute('type')).toBe('button')
    const panel = panelOf(glyph)
    expect(panel.getAttribute('popover')).toBe('auto')
    expect(panel.getAttribute('role')).toBe('group')
    // A closed panel stays in the document: it must not read as an open overlay.
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    // The title is drawn from `data-title`, never a second text node beside a heading.
    expect(panel.getAttribute('data-title')).toBe('Net revenue')
    expect(panel.textContent).toBe('After refunds.')
    expect(panel.getAttribute('aria-label')).toBe('What Net revenue means')
    for (const slot of document.querySelectorAll('[data-slot]')) {
      expect(infoHintParts as readonly string[]).toContain(slot.getAttribute('data-slot') ?? '')
    }
  })

  test('className is layout on the glyph', () => {
    render(
      <InfoHint label="Net" className="-my-0.5">
        x
      </InfoHint>,
    )
    expect(screen.getByRole('button').className).toContain('-my-0.5')
  })

  test('the server render is spans and a button, valid inside a paragraph', () => {
    const html = renderToString(<InfoHint label="Net">x</InfoHint>)
    expect(html).toContain('data-slot="info-hint"')
    expect(html).toContain('popover="auto"')
    expect(html).not.toContain('<div')
  })
})

describe('defineGlossary', () => {
  test('a term prints its definition under a capitalised title, in either capitalisation', () => {
    render(<Hint term="Errand" />)
    const errand = screen.getByRole('button', { name: 'What Errand means' })
    expect(panelOf(errand).getAttribute('data-title')).toBe('Errand')
    expect(panelOf(errand).textContent).toBe('A step only a person can do.')
    cleanup()
    render(<Hint term="held signal" />)
    const held = screen.getByRole('button', { name: 'What Held signal means' })
    expect(panelOf(held).getAttribute('data-title')).toBe('Held signal')
    expect(panelOf(held).textContent).toBe('A signal waiting on a decision.')
  })

  test('two terms that differ only in case throw, naming both as written', () => {
    expect(() => defineGlossary({ Errand: 'a', errand: 'b' })).toThrow(
      '"Errand" and "errand" are one term',
    )
  })

  test('an empty definition throws, naming the term', () => {
    expect(() => defineGlossary({ errand: ' ' })).toThrow('"errand" has an empty definition')
  })

  test('two terms that differ only in case throw, naming both', () => {
    expect(() => defineGlossary({ errand: 'a', Errand: 'b' })).toThrow(
      '"errand" and "Errand" are one term',
    )
  })

  test('a hover that outlasts the 150 ms timer does not throw', () => {
    jest.useFakeTimers()
    const { container } = render(<Hint term="errand" />)
    const button = container.querySelector('button')
    expect(button).not.toBeNull()
    fireEvent.pointerEnter(button as HTMLElement, { pointerType: 'mouse' })
    act(() => void jest.advanceTimersByTime(300))
    jest.useRealTimers()
  })

  test('a term the glossary does not define is a type error', () => {
    // @ts-expect-error `errnd` is not a term of this glossary
    const wrong = <Hint term="errnd" />
    expect(wrong).toBeDefined()
  })
})
