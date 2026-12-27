import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { IntlScope } from '../core/provider-props'
import { Progress, Ring, progressParts } from './progress'

afterEach(cleanup)

describe('progress module', () => {
  test('every part carries data-slot and progressParts lists them', () => {
    const { container } = render(
      <>
        <Progress value={10} aria-label="Upload" />
        <Ring value={10} sentence="Disk" />
      </>,
    )
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    for (const slot of Object.values(progressParts)) expect(slots).toContain(slot)
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<Ring value={50} sentence="Disk" />)
    expect(html).toContain('data-slot="ring"')
  })
})

describe('Progress', () => {
  test('is a progressbar with its name and a percentage value text', () => {
    const { getByRole } = render(<Progress value={40} aria-label="Upload" />)
    const bar = getByRole('progressbar')
    expect(bar.getAttribute('aria-label')).toBe('Upload')
    expect(bar.getAttribute('aria-valuenow')).toBe('40')
    expect(bar.getAttribute('aria-valuetext')).toBe('40%')
  })

  test('the value text follows the page locale', () => {
    const { getByRole } = render(
      <IntlScope locale="de-DE">
        <Progress value={40} aria-label="Upload" />
      </IntlScope>,
    )
    expect(getByRole('progressbar').getAttribute('aria-valuetext')).toBe('40\u00a0%')
  })

  test('null is indeterminate', () => {
    const { getByRole } = render(<Progress value={null} aria-labelledby="h" />)
    const bar = getByRole('progressbar')
    expect(bar.hasAttribute('data-indeterminate')).toBe(true)
    expect(bar.hasAttribute('aria-valuenow')).toBe(false)
  })

  test('a non-finite value is indeterminate, as null is, never 0 percent', () => {
    const nan = render(<Progress value={Number.NaN} aria-label="Upload" />).container.querySelector(
      '[role="progressbar"]',
    )!
    const none = render(<Progress value={null} aria-label="Upload" />).container.querySelector(
      '[role="progressbar"]',
    )!
    expect(nan.getAttribute('aria-valuenow')).toBe(none.getAttribute('aria-valuenow'))
    expect(nan.getAttribute('aria-valuenow')).not.toBe('0')
  })

  test('tone colors the fill, default accent', () => {
    const { getAllByRole } = render(
      <>
        <Progress value={1} aria-label="a" tone="bad" />
        <Progress value={1} aria-label="b" />
      </>,
    )
    const [bad, accent] = getAllByRole('progressbar')
    expect(bad?.className).toContain('*:bg-bad')
    expect(accent?.className).toContain('*:bg-brand-fill')
  })
})

describe('Ring', () => {
  test('prints the percentage in the middle and exposes it as value text', () => {
    const { getByRole, getByText } = render(<Ring value={42} sentence="Disk" />)
    expect(getByText('42%')).toBeTruthy()
    const ring = getByRole('progressbar')
    expect(ring.getAttribute('aria-label')).toBe('Disk')
    expect(ring.getAttribute('aria-valuenow')).toBe('42')
    expect(ring.getAttribute('aria-valuetext')).toBe('42%')
  })

  test('de-DE prints the percent with a comma', () => {
    const { getByRole } = render(
      <IntlScope locale="de-DE">
        <Ring value={42.5} sentence="Speicher" />
      </IntlScope>,
    )
    expect(getByRole('progressbar').getAttribute('aria-valuetext')).toBe('42,5\u00a0%')
  })

  test('digits sets the decimals and min/max rescale', () => {
    const { getByRole } = render(<Ring value={5} min={0} max={8} digits={0} sentence="x" />)
    expect(getByRole('progressbar').getAttribute('aria-valuetext')).toBe('63%')
  })

  test('label={false} draws the arc alone, beside included, and takes the size given', () => {
    const { getByRole } = render(
      <Ring
        value={60}
        sentence="Reveal in 6 seconds"
        label={false}
        beside={{ value: '60' }}
        className="size-6"
      />,
    )
    const ring = getByRole('progressbar')
    expect(ring.textContent).toBe('')
    expect(ring.getAttribute('aria-label')).toBe('Reveal in 6 seconds')
    expect(ring.className).toContain('size-6')
    expect(ring.className).not.toContain('size-4')
    expect(ring.querySelectorAll('circle')).toHaveLength(2)
  })

  test('tone current draws arc and track in the surrounding ink', () => {
    const { container } = render(
      <button type="button">
        <Ring value={60} sentence="Reveal in 6 seconds" tone="current" label={false} />
      </button>,
    )
    const arc = container.querySelector('[data-slot="ring"] circle:last-child')
    expect(container.querySelector('[data-slot="ring"]')?.className).toContain('text-current')
    expect(arc?.getAttribute('class')).toContain('stroke-current')
    const track = container.querySelector('[data-slot="ring"] circle:first-child')
    expect(track?.getAttribute('class')).toBe('stroke-current')
    expect(track?.getAttribute('stroke-opacity')).toBe('0.3')
  })

  test('another tone keeps the neutral track', () => {
    const { container } = render(<Ring value={60} sentence="x" tone="good" label={false} />)
    expect(container.querySelector('circle')?.getAttribute('class')).toBe('stroke-selected')
  })

  test('the arc is clamped to the scale', () => {
    const { container } = render(<Ring value={250} sentence="x" />)
    const arc = container.querySelectorAll('circle')[1]
    expect(arc?.getAttribute('stroke-dasharray')).toBe('100 100')
  })
})
