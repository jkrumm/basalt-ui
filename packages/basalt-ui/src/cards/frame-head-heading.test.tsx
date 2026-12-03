/** A frame's title as a heading, its info as paragraphs, and a footer whose labels are never cut. */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { BarList } from './bar-list'
import { DataPanel } from './data-panel'
import { StatCard } from './stat-card'

afterEach(cleanup)

describe('a frame title', () => {
  test('is a heading of the given level', () => {
    render(<StatCard title="Leads" value={9} headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Leads' })).toBeDefined()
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
    for (const dt of footer?.querySelectorAll('dt') ?? []) {
      expect(dt.className).not.toContain('truncate')
    }
  })
})
