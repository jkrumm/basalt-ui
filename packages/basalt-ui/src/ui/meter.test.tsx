import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { useChartFocus } from '../charts/focus'
import { IntlScope } from '../core/provider-props'
import type { MeterZone } from '../core/ports'
import { Meter, meterParts } from './meter'

afterEach(cleanup)

const ZONES: [MeterZone, MeterZone, MeterZone] = [
  { to: 0.8, tone: 'info', label: 'Detraining' },
  { to: 1.3, tone: 'good', label: 'Optimal' },
  { to: 2, tone: 'bad', label: 'Overreaching' },
]

describe('meter module', () => {
  test('a bare scale draws the track alone and keeps its name', () => {
    const { container, getByRole } = render(<Meter bare sentence="Load" value={1} max={2} />)
    const meter = getByRole('meter')
    expect(meter.getAttribute('aria-label')).toBe('Load')
    expect(meter.getAttribute('data-form')).toBe('bare')
    expect(container.querySelector('[data-readout]')).toBeNull()
  })

  test('a bare scale keeps a stub of fill for a small value, and none at zero', () => {
    const { container, rerender } = render(<Meter bare sentence="Load" value={0.02} max={1} />)
    expect(container.querySelector('[data-fill]')?.className).toContain('min-w-1')
    rerender(<Meter bare sentence="Load" value={0} max={1} />)
    expect(container.querySelector('[data-fill]')?.className).not.toContain('min-w-1')
    rerender(<Meter sentence="Load" value={0.02} max={1} />)
    expect(container.querySelector('[data-fill]')?.className).not.toContain('min-w-1')
  })

  test('parts: quiet overrides the strength of a tone, either way', () => {
    const { container } = render(
      <Meter
        sentence="Runs"
        parts={[
          { label: 'In work', value: 3, tone: 'info' },
          { label: 'Checking', value: 2, tone: 'info', quiet: true },
          { label: 'Idle', value: 1, tone: 'neutral', quiet: false },
          { label: 'Done', value: 1, tone: 'good' },
        ]}
      />,
    )
    const cls = (label: string) =>
      container.querySelector(`[data-part="${label}"]`)?.className ?? ''
    expect(cls('In work')).toContain('bg-info')
    expect(cls('In work')).not.toContain('bg-info/55')
    expect(cls('Checking')).toContain('bg-info/55')
    expect(cls('Idle')).not.toContain('bg-muted-foreground/55')
    expect(cls('Done')).toContain('bg-good/55')
  })

  test('linked parts expose a legend even without legend and leave focus keys on links alone', () => {
    const parts = [
      { label: 'Running', value: 3, tone: 'accent', href: '#running' },
      { label: 'Held', value: 0, tone: 'warn', href: '#held' },
      { label: 'Done', value: 1, tone: 'good' },
    ] as const
    function FocusedMeter() {
      const focus = useChartFocus(parts, { announce: (part) => part.label })
      return <Meter sentence="Open work" parts={parts} focus={focus} />
    }
    const { container, getByRole } = render(<FocusedMeter />)
    const running = getByRole('link', { name: '3 Running' })
    const held = getByRole('link', { name: '0 Held' })
    expect(container.querySelectorAll('[data-meter-legend] a')).toHaveLength(2)
    expect(container.querySelector('[data-meter-legend]')?.textContent).toContain('1 Done')
    expect(running.getAttribute('href')).toBe('#running')
    expect(held.getAttribute('href')).toBe('#held')
    const track = container.querySelector('[data-part="Running"] a')!
    expect(track.getAttribute('tabindex')).toBe('-1')
    expect(track.closest('[aria-hidden="true"]')).not.toBeNull()
    running.focus()
    expect(fireEvent.keyDown(running, { key: 'ArrowRight' })).toBe(true)
    expect(fireEvent.keyDown(running, { key: 'Enter' })).toBe(true)
  })

  test('the part carries data-slot and meterParts lists it', () => {
    const { container } = render(<Meter sentence="Load" value={1} max={2} />)
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    expect(slots).toEqual([...meterParts])
  })

  test('server render keeps the slot', () => {
    expect(renderToString(<Meter sentence="Load" value={1} max={2} />)).toContain(
      'data-slot="meter"',
    )
  })

  test('is a named meter with its value', () => {
    const { getByRole } = render(<Meter sentence="Load" value={1} max={2} />)
    const meter = getByRole('meter')
    expect(meter.getAttribute('aria-label')).toBe('Load')
    expect(meter.getAttribute('aria-valuenow')).toBe('1')
    expect(meter.getAttribute('aria-valuemax')).toBe('2')
  })

  test('prints the active zone label as text, and moves with the value', () => {
    const { getByText, queryByText, rerender } = render(
      <Meter sentence="Load" value={1.1} max={2} zones={ZONES} />,
    )
    expect(getByText('Optimal')).toBeTruthy()
    expect(queryByText('Overreaching')).toBeNull()
    rerender(<Meter sentence="Load" value={1.7} max={2} zones={ZONES} />)
    expect(getByText('Overreaching')).toBeTruthy()
    expect(queryByText('Optimal')).toBeNull()
  })

  test('a value on a boundary belongs to the lower zone; one past the last stays in the last', () => {
    const { getByText, rerender } = render(<Meter sentence="L" value={0.8} max={2} zones={ZONES} />)
    expect(getByText('Detraining')).toBeTruthy()
    rerender(<Meter sentence="L" value={5} max={2} zones={ZONES} />)
    expect(getByText('Overreaching')).toBeTruthy()
  })

  test('the value text names the zone', () => {
    const { getByRole } = render(<Meter sentence="Load" value={1.1} max={2} zones={ZONES} />)
    expect(getByRole('meter').getAttribute('aria-valuetext')).toBe('1.1, Optimal')
  })

  test('draws one tinted segment per zone and a marker', () => {
    const { container } = render(<Meter sentence="Load" value={1.1} max={2} zones={ZONES} />)
    expect(container.querySelectorAll('rect')).toHaveLength(3)
    expect(container.querySelector('line')).not.toBeNull()
  })

  test('without zones it is a plain fill with no zone word', () => {
    const { container } = render(<Meter sentence="Disk" value={30} max={100} tone="warn" />)
    expect(container.querySelector('svg')).toBeNull()
    expect(container.querySelector('[data-fill]')).not.toBeNull()
    expect(container.firstElementChild?.className).toContain('bg-warn')
  })

  test('null value prints a dash and draws no marker', () => {
    const { container, getByRole } = render(
      <Meter sentence="Load" value={null} max={2} zones={ZONES} />,
    )
    expect(container.querySelector('line')).toBeNull()
    expect(getByRole('meter').getAttribute('aria-valuetext')).toBe('—')
  })

  test('a caption names the value on screen and in the value text', () => {
    const { container, getByRole } = render(
      <Meter sentence="Pass progress by cost" value={13.89} max={20} caption="spent" />,
    )
    expect(container.querySelector('[data-readout]')?.textContent).toBe('13.89 spent')
    expect(getByRole('meter').getAttribute('aria-valuetext')).toBe('13.89 spent')
  })

  test('a zoned caption sits before the zone word in the value text', () => {
    const { getByRole } = render(
      <Meter sentence="Load" value={1.1} max={2} zones={ZONES} caption="ACWR" />,
    )
    expect(getByRole('meter').getAttribute('aria-valuetext')).toBe('1.1 ACWR, Optimal')
  })

  test('ticks mark the track and print their formatted value', () => {
    const { container } = render(
      <Meter
        sentence="Deadlift to squat"
        value={1.5}
        min={0.5}
        max={1.875}
        zones={ZONES}
        ticks={[1, 1.25]}
        format={(v) => v.toFixed(2)}
      />,
    )
    expect(container.querySelectorAll('[data-meter-tick]')).toHaveLength(2)
    const labels = [...container.querySelectorAll('[data-meter-tick-label]')]
    expect(labels.map((l) => l.textContent)).toEqual(['1.00', '1.25'])
  })

  test('a cause prints under the readout and describes the meter', () => {
    const { getByRole, getByText } = render(
      <Meter sentence="Pull-up to bodyweight" value={0.12} max={1} cause="70 % under 0.40" />,
    )
    const cause = getByText('70 % under 0.40')
    expect(getByRole('meter').getAttribute('aria-describedby')).toBe(cause.id)
  })

  test('readout false drops the value and keeps the zone word', () => {
    const { container } = render(
      <Meter
        sentence="Load"
        value={1.1}
        max={2}
        zones={[
          { to: 1, label: 'Low', tone: 'warn' },
          { to: 2, label: 'Optimal', tone: 'good' },
        ]}
        readout={false}
      />,
    )
    expect(container.querySelector('[data-readout]')?.textContent).toBe('Optimal')
    expect(container.querySelector('[data-meter-caption]')).toBeNull()
  })

  test('a focus item spread lands on the meter root', () => {
    const { getByRole } = render(
      <Meter sentence="Load" value={1} max={2} {...{ 'data-chart-mark': '', 'data-dimmed': '' }} />,
    )
    const meter = getByRole('meter')
    expect(meter.hasAttribute('data-chart-mark')).toBe(true)
    expect(meter.hasAttribute('data-dimmed')).toBe(true)
  })

  test('format prints the value; the page locale prints it by default', () => {
    const { getByText, rerender } = render(
      <Meter sentence="L" value={1.1} max={2} format={(v) => `${v.toFixed(2)} ACWR`} />,
    )
    expect(getByText('1.10 ACWR')).toBeTruthy()
    rerender(
      <IntlScope locale="de-DE">
        <Meter sentence="L" value={1.5} max={2} />
      </IntlScope>,
    )
    expect(getByText('1,5')).toBeTruthy()
  })
})

describe('Meter part detail', () => {
  const PARTS = [
    { label: 'Done', value: 4, tone: 'good', detail: 'Closed and checked.' },
    { label: 'Open', value: 2, tone: 'warn', detail: 'Waiting on review.' },
    { label: 'Idle', value: 1, tone: 'neutral' },
  ] as const
  function Focused() {
    const focus = useChartFocus(PARTS, { announce: (part) => part.label })
    return (
      <>
        <Meter sentence="Work by state" parts={PARTS} focus={focus} />
        {focus.live}
      </>
    )
  }
  const detail = (container: HTMLElement) => container.querySelector('[data-meter-detail]')
  const readout = (container: HTMLElement) => container.querySelector('[data-readout]')?.textContent
  const strip = (r: ReturnType<typeof render>) => r.getByRole('group', { name: 'Work by state' })

  test('no detail is printed before a focus', () => {
    const r = render(<Focused />)
    expect(detail(r.container)?.textContent).toBe('\u00a0')
    expect(r.queryByText('Closed and checked.')).toBeNull()
    expect(readout(r.container)).toBe('7')
  })

  test('Home focuses the first part and prints its detail under the readout', () => {
    const r = render(<Focused />)
    fireEvent.keyDown(strip(r), { key: 'Home' })
    expect(readout(r.container)).toBe('4 Done')
    expect(detail(r.container)?.textContent).toBe('Closed and checked.')
  })

  test('ArrowRight moves the detail with the focus', () => {
    const r = render(<Focused />)
    fireEvent.keyDown(strip(r), { key: 'Home' })
    fireEvent.keyDown(strip(r), { key: 'ArrowRight' })
    expect(readout(r.container)).toBe('2 Open')
    expect(detail(r.container)?.textContent).toBe('Waiting on review.')
  })

  test('the focused part rings itself, and only that part', () => {
    const r = render(<Focused />)
    fireEvent.keyDown(strip(r), { key: 'Home' })
    fireEvent.keyDown(strip(r), { key: 'ArrowRight' })
    const parts = [...r.container.querySelectorAll('[data-part]')]
    const focused = parts.filter((part) => part.hasAttribute('data-focused'))
    expect(focused.map((part) => part.getAttribute('data-part'))).toEqual(['Open'])
    expect(focused[0]!.className).toContain('data-focused:outline-foreground')
  })

  test('a focused part without a detail leaves the line empty', () => {
    const r = render(<Focused />)
    fireEvent.keyDown(strip(r), { key: 'End' })
    expect(readout(r.container)).toBe('1 Idle')
    expect(detail(r.container)?.textContent).toBe('\u00a0')
  })

  test('Escape lets go and the line empties', () => {
    const r = render(<Focused />)
    fireEvent.keyDown(strip(r), { key: 'Home' })
    fireEvent.keyDown(strip(r), { key: 'Escape' })
    expect(readout(r.container)).toBe('7')
    expect(detail(r.container)?.textContent).toBe('\u00a0')
  })

  test('the detail line is hidden from assistive tech and adds no data-slot', () => {
    const r = render(<Focused />)
    expect(detail(r.container)?.getAttribute('aria-hidden')).toBe('true')
    const slots = [...r.container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    expect(slots).toEqual([...meterParts])
  })

  test('without a focus no detail line is drawn', () => {
    const { container } = render(<Meter parts={PARTS} sentence="Work by state" />)
    expect(detail(container)).toBeNull()
  })

  test('with a focus and no detail on any part no line is drawn', () => {
    const plain = PARTS.map(({ label, value, tone }) => ({ label, value, tone }))
    function Bare() {
      const focus = useChartFocus(plain, { announce: (part) => part.label })
      return <Meter sentence="Work by state" parts={plain} focus={focus} />
    }
    const { container } = render(<Bare />)
    expect(detail(container)).toBeNull()
  })

  test('inline layout puts the line on its own row', () => {
    function Inline() {
      const focus = useChartFocus(PARTS, { announce: (part) => part.label })
      return <Meter sentence="Work by state" layout="inline" parts={PARTS} focus={focus} />
    }
    const { container } = render(<Inline />)
    expect(detail(container)?.className).toContain('basis-full')
  })
})
