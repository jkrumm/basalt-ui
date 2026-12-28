import { expect, test } from 'bun:test'
import { render } from '@testing-library/react'
import { Lines } from './parts/lines'

test('the div the engine listens on is presentational, so it is no nameless pressable group', () => {
  const { container } = render(
    <Lines
      label="Daily series"
      data={[
        { day: 1, value: 2 },
        { day: 2, value: 3 },
      ]}
      x={{ value: (p) => p.day }}
      series={[
        {
          mark: 'line',
          key: 'value',
          label: 'Value',
          color: { light: 'currentColor', dark: 'currentColor' },
          y: (p) => p.value,
        },
      ]}
    />,
  )
  const surface = container.querySelector('.ts-chart-surface')
  expect(surface?.getAttribute('role')).toBe('presentation')
})
