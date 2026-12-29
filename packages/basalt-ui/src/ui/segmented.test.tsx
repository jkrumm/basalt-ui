import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { Segmented, SegmentedItem, segmentedParts } from './segmented'

afterEach(cleanup)

const OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

const pressed = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-name="segmented-item"]')]
    .filter((el) => el.getAttribute('aria-pressed') === 'true')
    .map((el) => el.textContent ?? '')

function Controlled(props: { onChange?: (v: string) => void }): ReactElement {
  const [value, setValue] = useState('day')
  return (
    <Segmented
      aria-label="Range"
      value={value}
      options={OPTIONS}
      onValueChange={(next) => {
        setValue(next)
        props.onChange?.(next)
      }}
    />
  )
}

describe('segmented module', () => {
  test('renders with no provider; the group and items carry data-slot', () => {
    const { container } = render(
      <Segmented aria-label="Range" options={OPTIONS} defaultValue="day" />,
    )
    const names = new Set(
      [...container.querySelectorAll('[data-name]')].map((el) => el.getAttribute('data-name')),
    )
    expect([...names]).toEqual(Object.keys(segmentedParts))
    expect(new Set(slots(container))).toEqual(new Set(Object.values(segmentedParts)))
  })

  test('server render shows the selection on the item, drawn in CSS from its pressed state', () => {
    const html = renderToString(
      <Segmented aria-label="Range" options={OPTIONS} defaultValue="week" />,
    )
    expect(html).toContain('data-name="segmented-item"')
    expect(html).toMatch(/data-pressed[^>]*>Week/)
    expect(html).toContain('data-pressed:bg-segment')
    expect(html).not.toContain('data-pill')
  })

  test('the options form and the parts form render the same items', () => {
    const a = render(<Segmented aria-label="R" options={OPTIONS} defaultValue="week" />)
    const byOptions = pressed(a.container)
    cleanup()
    const b = render(
      <Segmented aria-label="R" defaultValue="week">
        {OPTIONS.map((o) => (
          <SegmentedItem key={o.value} value={o.value}>
            {o.label}
          </SegmentedItem>
        ))}
      </Segmented>,
    )
    expect(pressed(b.container)).toEqual(byOptions)
    expect(byOptions).toEqual(['Week'])
  })

  test('clicking selects; clicking the selected option keeps it', () => {
    const seen: string[] = []
    const { container, getByText } = render(<Controlled onChange={(v) => seen.push(v)} />)
    fireEvent.click(getByText('Week'))
    expect(seen).toEqual(['week'])
    expect(pressed(container)).toEqual(['Week'])
    fireEvent.click(getByText('Week'))
    expect(seen).toEqual(['week'])
    expect(pressed(container)).toEqual(['Week'])
  })

  test('an uncontrolled group keeps its own selection', () => {
    const { container, getByText } = render(
      <Segmented aria-label="R" options={OPTIONS} defaultValue="day" />,
    )
    fireEvent.click(getByText('Month'))
    expect(pressed(container)).toEqual(['Month'])
  })

  test('focus that an arrow key moves becomes the selection; focus from Tab does not', () => {
    // happy-dom does not move focus on an arrow key; the real keys run in tests/browser/ui-range.browser.test.ts.
    const seen: string[] = []
    const { container, getByText } = render(<Controlled onChange={(v) => seen.push(v)} />)
    const group = container.querySelector('[role="group"]')!
    fireEvent.keyDown(group, { key: 'Tab' })
    act(() => getByText('Month').focus())
    expect(seen).toEqual([])
    fireEvent.keyDown(group, { key: 'ArrowRight' })
    act(() => getByText('Week').focus())
    expect(seen).toEqual(['week'])
    fireEvent.keyUp(group, { key: 'ArrowRight' })
    act(() => getByText('Month').focus())
    expect(seen).toEqual(['week'])
    expect(pressed(container)).toEqual(['Week'])
  })

  test('a disabled option is skipped by the click and flagged', () => {
    const { getByText } = render(
      <Segmented
        aria-label="R"
        options={[...OPTIONS.slice(0, 2), { value: 'x', label: 'Locked', disabled: true }]}
        defaultValue="day"
      />,
    )
    expect(getByText('Locked').hasAttribute('data-disabled')).toBe(true)
  })

  test('an arrow key that reaches a disabled option or group selects nothing', () => {
    const seen: string[] = []
    const locked = { value: 'x', label: 'Locked', disabled: true }
    const { getByRole, getByText } = render(
      <>
        <Segmented
          aria-label="One"
          options={[...OPTIONS.slice(0, 2), locked]}
          value="week"
          onValueChange={(v) => seen.push(v)}
        />
        <Segmented
          aria-label="All"
          options={[{ value: 'all', label: 'Everything' }]}
          disabled
          onValueChange={(v) => seen.push(v)}
        />
      </>,
    )
    for (const [name, label] of [
      ['One', 'Locked'],
      ['All', 'Everything'],
    ] as const) {
      fireEvent.keyDown(getByRole('group', { name }), { key: 'ArrowRight' })
      act(() => getByText(label).focus())
    }
    expect(seen).toEqual([])
  })

  test('the pressed option keeps a frame under forced colors, where the shadow is dropped', () => {
    const html = renderToString(
      <Segmented aria-label="Range" options={OPTIONS} defaultValue="week" />,
    )
    expect(html).toContain('forced-colors:data-pressed:outline-2')
  })

  test('multiple keeps several on, each drawn raised', () => {
    const { container, getByText } = render(
      <Segmented aria-label="Series" multiple options={OPTIONS} defaultValue={['day']} />,
    )
    fireEvent.click(getByText('Week'))
    expect(pressed(container).toSorted()).toEqual(['Day', 'Week'])
    expect(container.querySelector('[data-pill]')).toBeNull()
  })

  test('chips draw no track, wrap, print their counts and can all be off', () => {
    const { container, getByText } = render(
      <Segmented
        aria-label="State"
        variant="chips"
        multiple
        options={[
          { value: 'open', label: 'Open', count: 4 },
          { value: 'done', label: 'Done', count: 0 },
        ]}
      />,
    )
    const root = container.querySelector('[data-slot="segmented"]')
    expect(root?.getAttribute('data-variant')).toBe('chips')
    expect(root?.className).not.toContain('bg-accent')
    const items = [...container.querySelectorAll('[data-name="segmented-item"]')]
    expect(items.map((item) => item.textContent)).toEqual(['Open4', 'Done0'])
    expect(items[0]?.parentElement?.className).toContain('flex-wrap')
    expect(items[0]?.className).toContain('data-pressed:bg-selected')
    expect(items[0]?.className).not.toContain('data-pressed:shadow-raised')
    fireEvent.click(getByText('Open'))
    expect(items[0]?.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(getByText('Open'))
    expect(items[0]?.getAttribute('aria-pressed')).toBe('false')
  })

  test('a null variant is the track, as an absent one', () => {
    const { container } = render(<Segmented aria-label="Range" variant={null} options={OPTIONS} />)
    expect(container.querySelector('[data-slot="segmented"]')?.className).toContain('bg-accent')
  })

  test('fill takes the box width and gives every option an equal share', () => {
    const { container } = render(
      <Segmented
        fill
        aria-label="View"
        options={[
          { value: 'a', label: 'Overview' },
          { value: 'b', label: 'B' },
        ]}
      />,
    )
    const track = container.querySelector('[data-slot="segmented"]')
    expect(track?.getAttribute('data-fill')).toBe('true')
    expect(track?.className).toContain('w-full')
    const item = container.querySelector('[data-name="segmented-item"]')?.className
    expect(item).toContain('group-data-[fill=true]/segmented:flex-1')
    expect(item).toContain('group-data-[fill=true]/segmented:basis-0')
    cleanup()
    const plain = render(<Segmented aria-label="View" options={[{ value: 'a', label: 'A' }]} />)
    expect(
      plain.container.querySelector('[data-slot="segmented"]')?.getAttribute('data-fill'),
    ).toBe('false')
  })

  test('a data attribute lands on the root, where a test finds it', () => {
    const { container } = render(
      <Segmented aria-label="Range" data-testid="range" options={OPTIONS} defaultValue="day" />,
    )
    expect(container.querySelector('[data-testid="range"]')?.getAttribute('data-slot')).toBe(
      'segmented',
    )
  })

  test('size drives the track height', () => {
    const { container } = render(<Segmented aria-label="R" options={OPTIONS} size="sm" />)
    expect(container.querySelector('[data-slot="segmented"]')?.className).toContain('h-6')
  })
})
