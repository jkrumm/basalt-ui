/** A frame's title as a heading, its info as paragraphs, and a footer whose labels are never cut. */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { ChartCard } from '../charts/parts/chart-card'
import { BasaltProvider } from '../core/provider'
import type { LinkComponent } from '../core/ports'
import { BarList } from './bar-list'
import { DataPanel } from './data-panel'
import { EventList } from './event-list'
import { RowList } from './row-list'
import { StatCard } from './stat-card'

afterEach(cleanup)

describe('a frame title', () => {
  test('is a heading of the given level', () => {
    render(<StatCard title="Leads" value={9} headingLevel={4} />)
    expect(screen.getByRole('heading', { level: 4, name: 'Leads' })).toBeDefined()
  })

  test('is a level-3 heading without a level', () => {
    render(<StatCard title="Leads" value={9} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Leads' })).toBeDefined()
  })

  test('takes each level on a data panel and a bar list', () => {
    render(
      <DataPanel
        title="Runs"
        headingLevel={2}
        phase="ready"
        bodySize={{ rows: 1 }}
        body={() => null}
      />,
    )
    render(<BarList title="Top pages" headingLevel={4} items={[]} phase="ready" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Runs' })).toBeDefined()
    expect(screen.getByRole('heading', { level: 4, name: 'Top pages' })).toBeDefined()
  })

  test('is forwarded by a chart card, a row list and an event list', () => {
    render(<ChartCard title="Requests" headingLevel={2} chart={() => null} />)
    render(<RowList title="Open Issues" headingLevel={4} items={[]} />)
    render(<EventList title="Activity" headingLevel={2} items={[]} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Requests' })).toBeDefined()
    expect(screen.getByRole('heading', { level: 4, name: 'Open Issues' })).toBeDefined()
    expect(screen.getByRole('heading', { level: 2, name: 'Activity' })).toBeDefined()
  })
})

const paragraphs = (): (string | null)[] =>
  [...document.querySelectorAll('[data-slot="info-paragraph"]')].map((p) => p.textContent)

describe('a frame info', () => {
  test('a string is one text, no paragraph element', () => {
    render(<StatCard title="Leads" value={9} info="Open leads." />)
    expect(paragraphs()).toEqual([])
    expect(document.querySelector('[data-info-panel]')?.textContent).toContain('Open leads.')
  })

  test('an array draws one paragraph per entry', () => {
    render(
      <StatCard
        title="Leads"
        value={9}
        info={['Leads in the pipeline.', 'Open plus won.', 'Since Monday.']}
      />,
    )
    expect(paragraphs()).toEqual(['Leads in the pipeline.', 'Open plus won.', 'Since Monday.'])
  })
})

describe('an info link', () => {
  test('an entry with a link draws its words and an anchor with its label in the panel', () => {
    render(
      <StatCard
        title="Leads"
        value={9}
        info={[
          'Leads in the pipeline.',
          { text: 'Counted per month.', href: 'https://example.com/guide', label: 'Read more' },
        ]}
      />,
    )
    const panel = document.querySelector('[data-info-panel]')
    const anchor = panel?.querySelector('a[data-slot="info-link"]')
    expect(anchor?.textContent).toBe('Read more')
    expect(anchor?.getAttribute('href')).toBe('https://example.com/guide')
    expect(paragraphs()).toEqual(['Leads in the pipeline.', 'Counted per month. Read more'])
  })

  test('draws through the provider link', () => {
    const Marked: LinkComponent = ({ href, children }) => (
      <a data-routed="" href={typeof href === 'string' ? href : '#'}>
        {children}
      </a>
    )
    render(
      <BasaltProvider link={Marked}>
        <StatCard
          title="Leads"
          value={9}
          info={[{ text: 'Counted per month.', href: 'https://example.com/g', label: 'Read more' }]}
        />
      </BasaltProvider>,
    )
    expect(document.querySelector('[data-info-panel] a[data-routed]')?.textContent).toBe(
      'Read more',
    )
  })
})

test('an empty info array draws no glyph', () => {
  render(<StatCard title="Leads" value={9} info={[]} />)
  expect(document.querySelector('[data-slot="info-hint"]')).toBeNull()
})

describe('a stat footer', () => {
  test('never truncates a label, and lets the two facts wrap onto rows', () => {
    render(
      <StatCard
        title="Leads"
        value={9}
        footer={[
          { label: 'Target: at most 2.0', value: 1.4 },
          { label: 'Counted: 5 over 0 shipped Issues', value: 'ok' },
        ]}
      />,
    )
    const footer = document.querySelector('[data-slot="stat-footer"]')
    expect(footer?.className).toContain('flex-wrap')
    for (const label of footer?.querySelectorAll('dt, dt span') ?? []) {
      expect(label.className).not.toContain('truncate')
    }
  })
})
