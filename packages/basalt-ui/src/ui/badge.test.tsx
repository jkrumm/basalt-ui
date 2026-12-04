import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { CountBadge, DeltaBadge, Badge, badgeParts, deltaBadgeVariants } from './badge'

afterEach(cleanup)

describe('badge module', () => {
  test('every part carries data-slot and badgeParts lists them', () => {
    const { container } = render(
      <>
        <Badge>Draft</Badge>
        <CountBadge count={2} />
        <DeltaBadge value={1} polarity="neutral" />
      </>,
    )
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    expect(slots).toEqual([...badgeParts])
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<DeltaBadge value="+4%" polarity="up-good" />)
    expect(html).toContain('data-slot="delta-badge"')
  })

  test('Badge tints by tone and defaults to neutral', () => {
    const { getByText } = render(
      <>
        <Badge tone="bad">Overdue</Badge>
        <Badge>Draft</Badge>
      </>,
    )
    const chip = (word: string): string =>
      getByText(word).closest('[data-slot="badge"]')?.className ?? ''
    expect(chip('Overdue')).toContain('bg-bad-tint')
    expect(chip('Draft')).toContain('bg-selected')
    // The word ends in an ellipsis when its chip is squeezed: a flex box cannot cut its own text.
    expect(getByText('Draft').className).toContain('truncate')
  })

  test('CountBadge sets its text on the 12 px step, the one Badge uses', () => {
    const { getByText } = render(<CountBadge count={6} attention />)
    const cls = getByText('6').closest('[data-slot="count-badge"]')?.className ?? ''
    expect(cls).toContain('text-xs')
    expect(cls).not.toContain('text-micro')
  })

  test('CountBadge caps at max and is neutral until attention', () => {
    const { getByText } = render(
      <>
        <CountBadge count={120} />
        <CountBadge count={5} attention />
        <CountBadge count={7} max={9} />
      </>,
    )
    expect(getByText('99+').className).toContain('bg-selected')
    expect(getByText('5').className).toContain('bg-brand-fill')
    expect(getByText('7')).toBeTruthy()
  })
})

describe('DeltaBadge', () => {
  const read = (props: Parameters<typeof DeltaBadge>[0]): HTMLElement => {
    const { container } = render(<DeltaBadge {...props} />)
    return container.firstElementChild as HTMLElement
  }

  const matrix: Array<[Parameters<typeof DeltaBadge>[0], string, string]> = [
    [{ value: 12, polarity: 'up-good' }, 'up', 'good'],
    [{ value: -12, polarity: 'up-good' }, 'down', 'bad'],
    [{ value: 12, polarity: 'up-bad' }, 'up', 'bad'],
    [{ value: -12, polarity: 'up-bad' }, 'down', 'good'],
    [{ value: 12, polarity: 'neutral' }, 'up', 'neutral'],
    [{ value: -12, polarity: 'neutral' }, 'down', 'neutral'],
    [{ value: 0, polarity: 'up-good' }, 'zero', 'neutral'],
    [{ value: '+4.2%', polarity: 'up-good' }, 'up', 'good'],
    [{ value: '−3%', polarity: 'up-good' }, 'down', 'bad'],
    [{ value: '-3%', polarity: 'up-bad' }, 'down', 'good'],
    [{ value: '0%', polarity: 'up-bad' }, 'zero', 'neutral'],
    [{ value: '2 of 3 scheduled', polarity: 'up-good' }, 'none', 'neutral'],
    [{ value: '53 % of all', polarity: 'up-bad' }, 'none', 'neutral'],
    [{ value: 'new', polarity: 'up-good' }, 'none', 'neutral'],
  ]
  for (const [props, direction, tone] of matrix) {
    test(`${String(props.value)} ${props.polarity}: arrow ${direction}, verdict ${tone}`, () => {
      const el = read(props)
      cleanup()
      expect(el.getAttribute('data-direction')).toBe(direction)
      expect(el.getAttribute('data-tone')).toBe(tone)
    })
  }

  test('the verdict is in the words, not only the tint', () => {
    const el = read({ value: -3, polarity: 'up-good' })
    expect(el.textContent).toContain('Down, unfavourable')
  })

  test('a value with no sign draws no arrow and says no direction', () => {
    const el = read({ value: '2 of 3 scheduled', polarity: 'up-good' })
    expect(el.querySelector('svg')).toBeNull()
    expect(el.textContent).not.toMatch(/Up|Down|No change/)
    expect(el.textContent).toContain('2 of 3 scheduled')
  })

  test('the label rides along', () => {
    const el = read({ value: '+1', polarity: 'up-good', label: 'vs last week' })
    expect(el.textContent).toContain('vs last week')
  })
})

describe('DeltaBadge radius', () => {
  test('its pill takes a radius from the scale, never a free one', () => {
    const classes = deltaBadgeVariants({ tone: 'good' })
    expect(classes).toContain('rounded-chip')
    expect(classes).not.toContain('rounded-full')
  })
})
