/**
 * The tooltip of `Sparkline` and `MiniBars` (Issue 7365): a hover or a key step names the point over
 * its value, as the chart kinds' tooltip does, on a mark that has no label row too.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { MiniBars } from '../../core/spark/mini-bars'
import { Sparkline } from '../../core/spark/sparkline'

afterEach(cleanup)

const tip = (): HTMLElement | null => document.querySelector('[data-slot="spark-tip"]')
const plot = (): HTMLElement => document.querySelector<HTMLElement>('[data-slot="spark-plot"]')!

/**
 * Hovers a second, answering sparkline and waits for its tip. Its show delay starts after any the
 * mark under test could have started, so a tip still missing then is never coming.
 */
async function controlTip(): Promise<void> {
  const { container } = render(<Sparkline points={[5, 7]} sentence="Control" height={40} />)
  fireEvent.pointerMove(container.querySelector('[data-slot="spark-plot"]')!, {
    clientX: 0,
    pointerType: 'mouse',
  })
  await screen.findByText('7', { selector: '[data-slot="spark-tip"] *' })
}

const tips = (): number => document.querySelectorAll('[data-slot="spark-tip"]').length

describe('Sparkline tooltip', () => {
  test('a hover over a bare sparkline names the point over its value, with the unit', async () => {
    const points = [
      { value: 4, at: new Date('2026-12-01T00:00:00Z') },
      { value: 9, at: new Date('2026-12-02T00:00:00Z') },
    ]
    render(
      <Sparkline
        points={points}
        sentence="Sessions per day"
        height={40}
        format={(v) => `${v} sessions`}
      />,
    )
    expect(tip()).toBeNull()
    // happy-dom has no layout: every pointer lands on the last point.
    fireEvent.pointerMove(plot(), { clientX: 0, pointerType: 'mouse' })
    const shown = await screen.findByText('9 sessions')
    expect(shown.closest('[data-slot="spark-tip"]')).not.toBeNull()
    expect(tip()!.textContent).toContain('Dec 2')
    fireEvent.pointerLeave(plot())
    expect(tip()).toBeNull()
  })

  test('a key step on a sparkline with a label row shows it too', async () => {
    render(
      <Sparkline
        points={[10, 20, 30]}
        sentence="Shipped"
        height={72}
        axisLabels={['Mon', 'Today', 'Sun']}
      />,
    )
    fireEvent.keyDown(screen.getByRole('group', { name: 'Shipped' }), { key: 'Home' })
    const shown = await screen.findByText('10', { selector: '[data-slot="spark-tip"] *' })
    expect(shown).toBeDefined()
    expect(tip()!.textContent).toContain('#1')
  })

  test('a touch on a mark that cannot answer shows nothing', async () => {
    render(<Sparkline points={[1, 2, 3]} sentence="S" height={40} />)
    fireEvent.pointerDown(plot(), { clientX: 0, pointerType: 'touch' })
    await controlTip()
    expect(tips()).toBe(1)
  })

  test('tooltip={false} leaves it out', async () => {
    render(<Sparkline points={[1, 2, 3]} sentence="S" height={40} tooltip={false} />)
    fireEvent.pointerMove(plot(), { clientX: 0, pointerType: 'mouse' })
    await controlTip()
    expect(tips()).toBe(1)
  })
})

describe('MiniBars tooltip', () => {
  test('a hover over a bar reads its name over its value', async () => {
    const points = [
      { value: 3, label: 'W41' },
      { value: 8, label: 'W42' },
    ]
    render(<MiniBars points={points} sentence="Shipped per week" height={32} />)
    // happy-dom has no layout: every bar sits at 0, so the pointer lands on the first.
    fireEvent.pointerMove(plot(), { clientX: 0, pointerType: 'mouse' })
    await screen.findByText('W41')
    expect(tip()!.textContent).toBe('W413')
  })
})
