import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { frameTabs } from '../core/frame-regions'
import { CardFigure, CardFooter, CardStrip, CardTabs, frameKitParts } from './frame-kit'

afterEach(cleanup)

const TONE = { light: 'currentColor', dark: 'currentColor' }

describe('frame kit', () => {
  test('every part renders its slot; frameKitParts lists them', () => {
    const { container } = render(
      <>
        <CardTabs
          tabs={frameTabs(
            {
              key: 'tab',
              use: () => ['all', () => undefined],
              options: [{ value: 'all', label: 'All' }],
            },
            { label: 'Status', counts: { all: 3 } },
          )}
        />
        <CardStrip
          stats={[
            { label: 'Spend', value: 1 },
            { label: 'Sales', value: 2 },
          ]}
        />
        <CardFigure figure={{ value: 1 }} />
        <CardFooter
          footer={[{ label: 'Open', value: 1 }]}
          legend={[{ key: 'a', label: 'A', color: TONE, value: 4 }]}
        />
      </>,
    )
    const slots = new Set(
      [...container.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot')),
    )
    for (const part of frameKitParts) expect(slots.has(part)).toBe(true)
  })

  test('a loading strip holds its labels and draws bars for its values', () => {
    const { container, getByText } = render(
      <CardStrip
        phase="loading"
        stats={[
          { label: 'Spend', value: '$1' },
          { label: 'Sales', value: 2, sub: 'Avg 3' },
        ]}
      />,
    )
    expect(getByText('Spend')).toBeTruthy()
    expect(container.textContent).not.toContain('$1')
    expect(container.querySelectorAll('.animate-pulse').length).toBe(2)
  })

  test('a status-line footer joins its facts and keeps its end fact', () => {
    const { getByText } = render(
      <CardFooter
        footer={{
          line: ['Showing 18 of 18', '2 muted'],
          end: { label: 'Evaluated', value: '14:20' },
        }}
      />,
    )
    expect(getByText('Showing 18 of 18')).toBeTruthy()
    expect(getByText('2 muted')).toBeTruthy()
    expect(getByText('14:20')).toBeTruthy()
  })

  test('tabs select on arrow keys and show their counts', () => {
    let value = 'all'
    const tabs = frameTabs(
      {
        key: 'tab',
        use: () => [value as 'all' | 'risk', (next) => (value = next)],
        options: [
          { value: 'all', label: 'All' },
          { value: 'risk', label: 'At risk' },
        ],
      },
      { label: 'Status', counts: { all: 18, risk: 3 } },
    )
    const { getByRole } = render(<CardTabs tabs={tabs} />)
    const all = getByRole('tab', { name: 'All 18' })
    expect(all.getAttribute('aria-selected')).toBe('true')
    all.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(value).toBe('risk')
  })
})
