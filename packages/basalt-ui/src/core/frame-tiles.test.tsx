import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { FrameTilesRow } from './frame-tiles'
import { DataPanel } from '../cards/data-panel'
import { frameTabs, frameTiles } from './frame-regions'
import { enumSpec, multiSpec } from './frame-spec.test-support'

afterEach(cleanup)

const FACETS = [
  { value: 'high', count: 10 },
  { value: 'mid', count: 15 },
  { value: 'low', count: 5 },
] as const

const tileOf = (container: HTMLElement, value: string): HTMLElement => {
  const tile = container.querySelector<HTMLElement>(
    `[data-slot="card-tile"][data-value="${value}"]`,
  )
  if (tile === null) throw new Error(`no tile ${value}`)
  return tile
}

describe('frameTabs', () => {
  test('a tablist whose value matches no tab still takes Tab, on the first tab', () => {
    const { spec } = enumSpec(FACETS)
    const { container } = render(
      <DataPanel title="Leads" tabs={frameTabs(spec)} bodySize={{ rows: 3 }} body={() => null} />,
    )
    const tabs = [...container.querySelectorAll<HTMLElement>('[role="tab"]')]
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'false',
    ])
  })
})

describe('frameTiles', () => {
  test('a tile draws its label, count, share and note from the spec', () => {
    const { spec } = enumSpec(FACETS)
    const tiles = frameTiles(spec, { tones: { high: 'good' }, notes: { high: '1 unassigned' } })
    const { container } = render(<FrameTilesRow tiles={tiles} />)
    const high = tileOf(container, 'high')
    expect(container.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Intent')
    expect(high.querySelector('[data-slot="badge"]')?.textContent).toBe('High Intent')
    expect(high.querySelector('[data-slot="tile-count"]')?.textContent).toBe('10')
    expect(high.querySelector('[data-slot="tile-note"]')?.textContent).toBe('1 unassigned')
    expect(high.querySelector('[data-slot="meter"]')?.getAttribute('aria-valuenow')).toBe(
      '0.3333333333333333',
    )
    expect(high.querySelector('[data-readout]')?.textContent).toContain('33%')
    expect(tileOf(container, 'mid').querySelector('[data-readout]')?.textContent).toContain('50%')
    expect(tileOf(container, 'low').querySelector('[data-slot="tile-note"]')).toBeNull()
  })

  test('an option the facets omit counts 0 and a spec without facets draws dashes', () => {
    const zero = render(
      <FrameTilesRow tiles={frameTiles(enumSpec([{ value: 'high', count: 4 }]).spec)} />,
    )
    expect(
      tileOf(zero.container, 'low').querySelector('[data-slot="tile-count"]')?.textContent,
    ).toBe('0')
    cleanup()
    const none = render(<FrameTilesRow tiles={frameTiles(enumSpec().spec)} />)
    expect(none.container.querySelector('[data-slot="tile-count"]')?.textContent).toBe('–')
    expect(none.container.querySelector('[data-readout]')?.textContent).toContain('—')
  })

  test('pressing a tile sets the handle, pressing it again clears it', () => {
    const { spec, probe } = enumSpec(FACETS)
    const { container } = render(<FrameTilesRow tiles={frameTiles(spec)} />)
    expect(tileOf(container, 'mid').getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(tileOf(container, 'mid'))
    expect(probe.state.value).toBe('mid')
    expect(tileOf(container, 'mid').getAttribute('aria-pressed')).toBe('true')
    expect(tileOf(container, 'high').getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(tileOf(container, 'mid'))
    expect(probe.state.cleared).toBe(1)
  })

  test('pressing another tile moves an enum to it', () => {
    const { spec, probe } = enumSpec(FACETS, 'high')
    const { container } = render(<FrameTilesRow tiles={frameTiles(spec)} />)
    expect(tileOf(container, 'high').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(tileOf(container, 'low'))
    expect(probe.state.value).toBe('low')
  })

  test('a multi toggles membership and clears once the last member is released', () => {
    const { spec, probe } = multiSpec(FACETS, ['high'])
    const { container } = render(<FrameTilesRow tiles={frameTiles(spec)} />)
    fireEvent.click(tileOf(container, 'low'))
    expect(probe.state.value).toEqual(['high', 'low'])
    expect(tileOf(container, 'high').getAttribute('aria-pressed')).toBe('true')
    expect(tileOf(container, 'low').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(tileOf(container, 'high'))
    expect(probe.state.value).toEqual(['low'])
    expect(probe.state.cleared).toBe(0)
    fireEvent.click(tileOf(container, 'low'))
    expect(probe.state.cleared).toBe(1)
  })

  test('a loading tile draws bars for its count and share and keeps its label', () => {
    const { container } = render(
      <FrameTilesRow phase="loading" tiles={frameTiles(enumSpec(FACETS).spec)} />,
    )
    const high = tileOf(container, 'high')
    expect(high.textContent).toBe('High Intent')
    expect(high.querySelector('[data-slot="meter"]')).toBeNull()
    expect(high.querySelectorAll('.animate-pulse').length).toBe(3)
  })

  test('an empty or failed tile draws dashes, no note and no meter fill', () => {
    const { spec } = enumSpec(FACETS)
    const tiles = frameTiles(spec, { notes: { high: '1 unassigned' } })
    for (const phase of ['empty', 'error'] as const) {
      const { container } = render(<FrameTilesRow phase={phase} tiles={tiles} />)
      const high = tileOf(container, 'high')
      expect(high.querySelector('[data-slot="tile-count"]')?.textContent).toBe('–')
      expect(high.querySelector('[data-slot="tile-note"]')).toBeNull()
      expect(high.querySelector('[data-fill]')).toBeNull()
      expect(high.querySelector('[data-slot="badge"]')?.textContent).toBe('High Intent')
      cleanup()
    }
  })

  test('a DataPanel draws its tiles above its tabs, and a loading panel keeps the tile labels', () => {
    const { spec } = enumSpec(FACETS)
    const { container, rerender } = render(
      <DataPanel
        title="Leads"
        tiles={frameTiles(spec)}
        tabs={frameTabs(enumSpec(FACETS).spec)}
        bodySize={{ rows: 3 }}
        body={() => null}
      />,
    )
    const tilesEl = container.querySelector('[data-slot="card-tiles"]')
    const tabsEl = container.querySelector('[data-slot="card-tabs"]')
    expect(tilesEl).not.toBeNull()
    expect(
      tilesEl!.compareDocumentPosition(tabsEl!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    rerender(
      <DataPanel
        title="Leads"
        tiles={frameTiles(spec)}
        phase="loading"
        bodySize={{ rows: 3 }}
        body={() => null}
      />,
    )
    expect(tileOf(container, 'low').textContent).toBe('Low Intent')
  })
})
