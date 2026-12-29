import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { RowList } from './row-list'
import { StatCell } from './stat-cell'

afterEach(cleanup)

const Icon = () => <svg data-testid="icon" />

describe('RowList mark', () => {
  test('a mark with neither picture nor icon draws the letter of the label, hidden from the name', () => {
    const { container } = render(<RowList title="Apps" items={[{ label: 'Grafana', mark: {} }]} />)
    const avatar = container.querySelector('[data-slot="avatar"]')
    expect(avatar?.textContent).toBe('G')
    expect(avatar?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('[data-slot="row-list-main"]')?.textContent).toBe('GGrafana')
  })

  test('takes a picture and an icon', () => {
    const items = [
      { label: 'a', mark: { src: '/a.png' } },
      { label: 'b', mark: { icon: Icon } },
    ]
    // Markup, not a mounted tree: the test DOM fails every picture at once.
    const html = renderToStaticMarkup(<RowList title="Apps" items={items} />)
    expect(html).toContain('src="/a.png"')
    expect(html).toContain('data-testid="icon"')
  })

  test('a row without one has none', () => {
    const { container } = render(<RowList title="Apps" items={[{ label: 'a' }]} />)
    expect(container.querySelector('[data-slot="avatar"]')).toBeNull()
  })
})

describe('RowList chart', () => {
  test('calls the slot in a 20 px box, only on the rows that carry one', () => {
    const { container, getByText } = render(
      <RowList
        title="Apps"
        items={[
          { label: 'a', chart: (box) => <span>{`${box.height} ${box.phase}`}</span> },
          { label: 'b' },
        ]}
      />,
    )
    expect(getByText('20 ready')).toBeTruthy()
    expect(container.querySelectorAll('[data-slot="row-list-chart"]')).toHaveLength(1)
  })

  test('is not called while the list loads', () => {
    let calls = 0
    render(
      <RowList
        title="Apps"
        phase="loading"
        items={[
          {
            label: 'a',
            chart: () => {
              calls += 1
              return null
            },
          },
        ]}
      />,
    )
    expect(calls).toBe(0)
  })
})

describe('StatRow meter', () => {
  const rows = [
    { label: 'CPU', value: '34 %', meter: { sentence: 'CPU 34 %', value: 34, max: 100 } },
    { label: 'Disk', value: '92 %', meter: { sentence: 'Disk 92 %', value: 92, max: 100 } },
  ]

  test('draws a bare meter per row and takes a whole line on a phone', () => {
    const { container, getByRole } = render(<StatCell title="mini" value="Up" rows={rows} />)
    expect(container.querySelectorAll('[data-slot="stat-row-meter"]')).toHaveLength(2)
    expect(getByRole('meter', { name: 'CPU 34 %' })).toBeTruthy()
    expect(container.querySelector('[data-readout]')).toBeNull()
    expect(container.querySelector('[data-row-trend]')).toBeTruthy()
  })

  test('a row without one is unchanged', () => {
    const { container } = render(
      <StatCell title="mini" value="Up" rows={[{ label: 'CPU', value: '34 %' }]} />,
    )
    expect(container.querySelector('[data-slot="stat-row-meter"]')).toBeNull()
    expect(container.querySelector('[data-row-trend]')).toBeNull()
  })
})
