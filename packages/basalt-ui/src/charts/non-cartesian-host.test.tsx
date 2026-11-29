/**
 * A chart host that is not cartesian (a ring, a flow) fits the card body and the focus seam as they
 * are: a stub host draws its own marks from `useChartFocus` inside a `ChartCard`, the card's
 * figure reads the focus, and nothing in either names an x axis. A polar or flow kind can come later
 * (docs/ROADMAP.md) without a break.
 */
import { afterEach, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Box } from '../core/ports'
import type { ChartFocus } from './contract'
import { useChartFocus } from './focus'
import { ChartCard } from './parts/chart-card'

type Slice = { name: string; share: number }
const SLICES: readonly Slice[] = [
  { name: 'North', share: 0.5 },
  { name: 'South', share: 0.3 },
  { name: 'West', share: 0.2 },
]

/** A host with no x and no y: one mark per item, the focus target and the live region. */
function StubRingHost(props: { focus: ChartFocus<Slice>; box: Box; label: string }): ReactElement {
  const { focus, box, label } = props
  return (
    <div {...focus.target} aria-label={label} data-stub-host="" data-height={String(box.height)}>
      {focus.items.map((s, i) => (
        <span key={s.name} {...focus.item(i)} data-slice={s.name} />
      ))}
      {focus.live}
    </div>
  )
}

function Card(): ReactElement {
  const focus = useChartFocus(SLICES, { announce: (s) => `${s.name} ${s.share * 100} %` })
  return (
    <ChartCard
      title="Share by region"
      phase="ready"
      figure={{ value: focus.readout('100', (s) => String(s.share * 100)), unit: '%' }}
      legend={SLICES.map((s) => ({
        key: s.name,
        label: s.name,
        color: { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' },
      }))}
      chart={(box) => <StubRingHost focus={focus} box={box} label="Share by region" />}
    />
  )
}

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

test('a non-cartesian host mounts in a ChartCard and drives its figure through the focus seam', async () => {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => root?.render(<Card />))
  expect(el.querySelector('[data-stub-host]')?.getAttribute('data-height')).toBe('fill')
  expect(el.textContent).toContain('100')
  const south = el.querySelector<HTMLElement>('[data-slice="South"]')
  await act(async () => {
    south?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
    south?.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }))
  })
  expect(south?.hasAttribute('data-focused')).toBe(true)
  expect(el.textContent).toContain('30')
})
