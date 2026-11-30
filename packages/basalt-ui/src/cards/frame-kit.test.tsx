import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { frameTabs, frameTiles } from '../core/frame-regions'
import { FrameTilesRow } from '../core/frame-tiles'
import { enumSpec } from '../core/frame-spec.test-support'
import { CardFigure, CardFooter, CardStrip, CardTabs, frameKitParts } from './frame-kit'

afterEach(cleanup)

const TONE = { light: 'currentColor', dark: 'currentColor' }

describe('frame kit', () => {
  test('every part renders its slot; frameKitParts lists them', () => {
    const { container } = render(
      <>
        <FrameTilesRow tiles={frameTiles(enumSpec([{ value: 'high', count: 3 }]).spec)} />
        <CardTabs tabs={frameTabs(enumSpec([{ value: 'high', count: 3 }]).spec)} />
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
    const { spec, probe } = enumSpec(
      [
        { value: 'high', count: 18 },
        { value: 'mid', count: 3 },
      ],
      'high',
    )
    const { getByRole } = render(<CardTabs tabs={frameTabs(spec)} />)
    const high = getByRole('tab', { name: 'High Intent 18' })
    expect(high.getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(high, { key: 'ArrowRight' })
    expect(probe.state.value).toBe('mid')
  })

  test('tabs read their label and counts from the spec, and an option the facets omit counts 0', () => {
    const { spec } = enumSpec([{ value: 'high', count: 5 }])
    const { getByRole } = render(<CardTabs tabs={frameTabs(spec)} />)
    expect(getByRole('tablist').getAttribute('aria-label')).toBe('Intent')
    expect(getByRole('tab', { name: 'Low Intent 0' })).toBeTruthy()
  })

  test('tabs of a spec without facets draw no counts', () => {
    const { container } = render(<CardTabs tabs={frameTabs(enumSpec().spec)} />)
    expect(container.querySelector('[data-slot="tab-count"]')).toBeNull()
  })
})
