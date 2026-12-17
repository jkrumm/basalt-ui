import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { useChartFocus } from '../charts/focus'
import { RELEASE_MS } from '../core/focus-release'
import { FocusReadout } from './focus-readout'
import type { FocusReading } from './index'

afterEach(cleanup)

type Item = { id: string; name: string }
const ITEMS: readonly Item[] = [
  { id: 'a', name: 'Alpha' },
  { id: 'b', name: 'Bravo' },
]

const reading = (i: Item): FocusReading => ({
  title: i.name,
  subtitle: 'Service',
  status: [
    { label: 'Late', tone: 'warn' },
    { label: 'Paged', tone: 'bad' },
  ],
  figures: [
    { label: 'Share', value: '42%' },
    { label: 'Errors', value: '7' },
  ],
  meaning: 'Slower than its neighbours.',
  action: 'Raise the pool',
  hint: 'last week',
})

function Harness({
  size,
  testId,
  meaning,
}: {
  size?: 'line' | 'card' | 'tall'
  testId?: string
  meaning?: string
}): ReactElement {
  const focus = useChartFocus(ITEMS, { announce: (i) => i.name })
  const panel =
    size === 'line' ? (
      <FocusReadout
        focus={focus}
        rest="Nothing focused."
        label="Readout"
        size="line"
        read={(i) => `${i.name} is late.`}
        {...(testId !== undefined && { testId })}
      />
    ) : (
      <FocusReadout
        focus={focus}
        rest="Nothing focused."
        label="Readout"
        read={meaning === undefined ? reading : (i) => ({ ...reading(i), meaning })}
        {...(size !== undefined && { size })}
        {...(testId !== undefined && { testId })}
      />
    )
  return (
    <div data-testid="root" {...focus.target}>
      <span data-testid="m0" {...focus.item(0)} />
      <span data-testid="m1" {...focus.item(1)} />
      {panel}
    </div>
  )
}

const region = (view: ReturnType<typeof render>): HTMLElement =>
  view.getByRole('region', { name: 'Readout' })

describe('FocusReadout', () => {
  test('card shows the rest text, then the reading of the focused mark, in one 176 px box', async () => {
    const view = render(<Harness />)
    expect(region(view).textContent).toContain('Nothing focused.')
    expect(region(view).className).toContain('h-44')
    expect(region(view).className).toContain('[--basalt-card-edge:1rem]')
    expect(view.getByText('Nothing focused.').className).toContain('text-muted-foreground')

    await act(async () => {
      fireEvent.pointerEnter(view.getByTestId('m1'))
    })
    const box = region(view)
    expect(box.className).toContain('h-44')
    const text = box.textContent ?? ''
    for (const part of ['Bravo', 'Service', 'Late', 'Paged', 'Share', '42%', 'Errors']) {
      expect(text).toContain(part)
    }
    expect(text).toContain('Slower than its neighbours.')
    expect(text).toContain('Do: Raise the pool')
    expect(text).not.toContain('Nothing focused.')

    await act(async () => {
      fireEvent.pointerLeave(view.getByTestId('root'), { pointerType: 'mouse' })
      await new Promise((done) => setTimeout(done, RELEASE_MS + 40))
    })
    expect(region(view).textContent).toContain('Nothing focused.')
  })

  test('tall is 256 px, 224 px inside the default card edge, and its rest is muted', () => {
    const view = render(<Harness size="tall" />)
    expect(region(view).className).toContain('h-64')
    expect(region(view).className).toContain('[--basalt-card-edge:1rem]')
    expect(view.getByText('Nothing focused.').className).toContain('text-muted-foreground')
  })

  test('a tall meaning clamps at six lines, a card meaning at two', async () => {
    const long = 'x'.repeat(240)
    const view = render(<Harness size="tall" meaning={long} />)
    await act(async () => {
      fireEvent.pointerEnter(view.getByTestId('m0'))
    })
    expect(view.getByText(long).className).toContain('line-clamp-6')
    view.unmount()
    const card = render(<Harness meaning={long} />)
    await act(async () => {
      fireEvent.pointerEnter(card.getByTestId('m0'))
    })
    expect(card.getByText(long).className).toContain('line-clamp-2')
  })

  test('line is 40 px, takes the testId and shows a sentence', async () => {
    const view = render(<Harness size="line" testId="line-readout" />)
    const box = view.getByTestId('line-readout')
    expect(box.className).toContain('h-10')
    expect(box.textContent).toContain('Nothing focused.')
    await act(async () => {
      fireEvent.pointerEnter(view.getByTestId('m0'))
    })
    expect(view.getByTestId('line-readout').textContent).toBe('Alpha is late.')
  })
})
